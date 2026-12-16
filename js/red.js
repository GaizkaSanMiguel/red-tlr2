/* Pieza «98 proteínas»: explorador con buscador, confianza, tipos y ficha. */
Web.piezas.red = function (datos) {
  var $ = Web.$, red = datos.red, ficha = $("ficha");
  var P = Web.PALETA, g = Web.globo($("lienzo-red"), red, { marcarSinDato: true });
  // Sin nada elegido solo llevan nombre las tres del cliente y las más conectadas.
  var principales = ["TLR2", "NFKB1", "IL10"].concat(red.nodos.slice().sort(function (a, b) { return b.vecinas.length - a.vecinas.length; }).slice(1, 11).map(function (n) { return n.id; }));
  var elegida = null, tipo = null, tipoSobre = null, minimo = 0, paseo = null, turno = 0;
  var visible = function (a) { return a.score >= minimo; };

  var usados = Object.keys(Web.COLOR_TIPO).filter(function (t) { return red.nodos.some(function (n) { return n.tipo === t; }); });
  var botones = d3.select("#tipos").selectAll("button").data(usados).join("button").attr("type", "button")
    .on("pointerenter", function (e, t) { if (e.pointerType !== "touch" && !elegida) { parar(); tipoSobre = t; resaltar(null); } })
    .on("pointerleave", function () { if (tipoSobre) { tipoSobre = null; resaltar(null); } })
    .on("click", function (e, t) { tipo = tipo === t ? null : t; elegir(null); });
  botones.append("i").style("--c", function (t) { return Web.COLOR_TIPO[t]; });
  botones.append("span").text(Web.minuscula);
  botones.append("small").text(function (t) { return red.nodos.filter(function (n) { return n.tipo === t; }).length; });

  g.alPulsar = function (n) { elegir(n && n.id); };
  g.alPasar = function (n) { resaltar(n && n.id); };
  // Mientras nadie toca nada, el globo presenta las proteínas principales.
  function parar() { clearInterval(paseo); paseo = null; }
  addEventListener("vista", function () { if (paseo) { parar(); resaltar(null); } $("susurro").textContent = ""; });
  function presentar() {
    var n = red.porId.get(principales[turno++ % principales.length]);
    resaltar(n.id); g.mirar(n.id);
    $("susurro").textContent = n.id + ": " + Web.minuscula(n.tipo === "Otra" ? "otro tipo de proteína" : n.tipo) + ", con " + n.vecinas.length + " conexiones.";
  }
  ["pointerdown", "pointermove"].forEach(function (e) {
    $("lienzo-red").addEventListener(e, function () { if (paseo) { parar(); g.mirar(null); resaltar(null); } });
  });
  function encuadrar() {
    var t = g.tamano();
    if (innerWidth < 768 || !elegida) g.colocar(0.62, 0.425, 0.335);
    else g.encuadrar((t[0] - 310) / 2, t[1] * 0.47, Math.min(t[1] * 0.38, (t[0] - 310) * 0.36));
  }
  function dibujar() { g.medir(); encuadrar(); resaltar(null); }

  function resaltar(sobre) {
    var foco = sobre || elegida, tipo_ = tipoSobre || tipo, cerca = new Set([foco]);
    if (foco) red.porId.get(foco).vecinas.forEach(function (v) { if (visible(v.arista)) cerca.add(v.id); });
    var dentro = function (n) { return foco ? cerca.has(n.id) : !tipo_ || n.tipo === tipo_; };
    g.estilo(function (n) {
      return { color: Web.COLOR_TIPO[n.tipo], alfa: dentro(n) ? 1 : 0.13, escala: n.id === foco ? 1.8 : 1.1 };
    }, function (a) {
      if (!visible(a)) return { color: P.cielo, alfa: 0 };
      if (foco) return a.source === foco || a.target === foco ? { color: P.cielo, alfa: 0.95, ancho: 0.8 + a.fuentes.length * 0.7 } : { color: P.cielo, alfa: 0 };
      return { color: P.cielo, alfa: tipo_ ? 0.03 : 0.16, ancho: 0.6 + a.fuentes.length * 0.4 };
    });
    // El orden decide qué nombre gana si dos se pisan: primero la elegida y sus conexiones más fiables.
    g.nombrar(foco ? [foco].concat(red.porId.get(foco).vecinas.map(function (v) { return v.id; }).filter(function (id) { return cerca.has(id); }))
      : tipo_ ? red.nodos.filter(dentro).map(function (n) { return n.id; }) : principales);
    g.latir(foco || "TLR2");
    botones.attr("aria-pressed", function (t) { return t === tipo; });
  }

  function pintarFicha() {
    var f = d3.select(ficha);
    f.selectAll("*").remove();
    ficha.hidden = !elegida;
    if (!elegida) return;
    var n = red.porId.get(elegida), lista = n.vecinas.filter(function (v) { return visible(v.arista); });
    var sitios = n.localizaciones.map(function (l) { return Web.ZONA[l]; }).join(", ") || "localización sin dato";
    f.append("h2").text(n.id);
    f.append("button").attr("type", "button").attr("aria-label", "Cerrar la ficha").text("×").on("click", function () { elegir(null); $("buscar").focus(); });
    f.append("p").text(Web.minuscula(n.tipo).replace(/^./, function (l) { return l.toUpperCase(); }) + ". " + sitios.replace(/^./, function (l) { return l.toUpperCase(); }) + ". " +
      lista.length + (lista.length === 1 ? " conexión" : " conexiones") + (minimo ? " con esta confianza." : "."));
    var b = f.append("ul").attr("aria-label", "Conexiones, de más a menos confianza").selectAll("li").data(lista).join("li")
      .append("button").attr("type", "button").on("click", function (e, v) { elegir(v.id); ficha.focus({ preventScroll: true }); });
    b.append("b").text(function (v) { return v.id; });
    b.append("span").text(function (v) { return Web.decimal(v.arista.score); });
    b.append("small").text(function (v) { return Web.textoFuentes(v.arista); });
  }

  function elegir(id) {
    elegida = id;
    if (id) Web.medir("select_content", { content_type: "proteina", content_id: id });
    parar();
    $("v-red").classList.toggle("con-ficha", Boolean(id));
    if (id) tipo = null;
    $("buscar").value = id || "";
    resaltar(null);
    pintarFicha();
    encuadrar();
    g.mirar(id);
  }

  Web.buscador($("buscar"), red, {
    elegir: elegir,
    valor: function () { return elegida || ""; },
    mirar: function (id) { parar(); resaltar(id); g.mirar(id || elegida); }
  });

  // Confianza: encima del deslizador, cuántas conexiones hay en cada tramo.
  var tramos = d3.bin().domain([0, 1]).thresholds(d3.range(1, 20).map(function (i) { return i / 20; }))(red.aristas.map(function (a) { return a.score; }));
  var alto = d3.scaleSqrt([0, d3.max(tramos, function (t) { return t.length; })], [0, 30]);
  var barras = d3.select("#tramos").attr("viewBox", "0 0 200 30").attr("preserveAspectRatio", "none").selectAll("rect").data(tramos).join("rect")
    .attr("x", function (t, i) { return i * 10 + 1; }).attr("width", 8).attr("y", function (t) { return 30 - alto(t.length); }).attr("height", function (t) { return alto(t.length); });
  function confianza(v) {
    var nivel = v >= 0.9 ? ", muy alta" : v >= 0.7 ? ", alta" : v >= 0.4 ? ", media" : "";
    minimo = v;
    $("confianza").value = v;
    $("confianza").style.setProperty("--p", v / 0.95);
    $("confianza").setAttribute("aria-valuetext", v ? Web.decimal(v) + nivel : "todas");
    $("confianza-valor").textContent = v ? Web.decimal(v) + nivel : "todas";
    barras.classed("fuera", function (t) { return t.x0 < v - 0.001; });
    Web.rodar($("n-visibles"), red.aristas.filter(visible).length);
  }
  $("confianza").addEventListener("input", function () { parar(); confianza(+this.value); resaltar(null); pintarFicha(); });

  return {
    dibujar: dibujar, cerrar: function () { parar(); g.parar(); },
    abrir: function (id) { g.arrancar(); g.tono(P.noche, P.blanco); g.chispas(24); tipo = null; confianza(minimo); g.medir(); elegir(red.porId.has(id) ? id : null);
      if (!elegida && !Web.sinMovimiento() && Web.vista === "3D") { turno = 0; paseo = setInterval(presentar, 3400); }
    }
  };
};

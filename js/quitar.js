/* Pieza «¿Y si quitamos NFKB1?»: quita proteínas y cuenta cuáles siguen teniendo camino hasta TLR2. */
Web.piezas["sin-nfkb1"] = function (datos) {
  var $ = Web.$, red = datos.red, quitadas = new Set(), antes = [], P = Web.PALETA, g = Web.globo($("lienzo-quitar"), datos.red, {
    pulsar: "quitarla o devolverla",
    apunte: function (n) {
      if (n.id === "TLR2") return Web.minuscula(n.tipo) + ", el punto desde el que medimos";
      return quitadas.has(n.id) ? "quitada; haz clic para devolverla" : Web.minuscula(n.tipo) + ", " + Web.plural(n.vecinas.length, "conexión", "conexiones") + "; haz clic para quitarla";
    }
  });

  var alPrincipio = Web.alcanzables(red, new Set());

  g.alPulsar = function (n) { if (n) alternar(n.id); };
  g.alPasar = function (n) { pintar(n && n.id); };
  function dibujar() {
    g.medir();
    g.colocar(0.64, 0.44, 0.345);
    pintar();
  }
  function toca(a, id) { return a.source === id || a.target === id; }

  function pintar(sobre) {
    var vivas = Web.alcanzables(red, quitadas), sueltas = [];
    alPrincipio.forEach(function (id) { if (!vivas.has(id) && !quitadas.has(id)) sueltas.push(id); });
    var perdidas = red.aristas.filter(function (a) { return quitadas.has(a.source) || quitadas.has(a.target); }).length;

    var foco = sobre || (quitadas.size ? null : "NFKB1");      // de quién se resaltan las conexiones
    g.estilo(function (n) {
      if (quitadas.has(n.id)) return { color: P.blanco, hueco: 1, escala: 1.3, alfa: 0.8 };
      if (sueltas.includes(n.id)) return { color: P.tinta, escala: 2, aro: 1 };
      var clave = n.id === "TLR2" || n.id === foco;
      return { color: Web.COLOR_TIPO[n.tipo], escala: clave ? 1.8 : 1.05, aro: clave ? 1 : 0.55 };
    }, function (a) {
      if (quitadas.has(a.source) || quitadas.has(a.target)) return { color: P.blanco, alfa: 0 };
      return foco && toca(a, foco) ? { color: P.blanco, alfa: 1, ancho: 1.8 } : { color: P.cielo, alfa: 0.14 };
    });
    g.nombrar(Array.from(new Set((sobre ? [sobre] : []).concat(["TLR2"], sueltas, ["NFKB1"], Array.from(quitadas)))));
    $("quitar-nfkb1").textContent = quitadas.has("NFKB1") ? "Devolver NFKB1" : "Quitar NFKB1";

    Web.rodar($("n-perdidas"), perdidas); Web.rodar($("n-sueltas"), sueltas.length);
    $("devolver").disabled = !quitadas.size && !antes.length;
    $("devolver").textContent = quitadas.size || !antes.length ? "Devolver todas" : "Deshacer";
    g.latir(sobre || (quitadas.size ? null : "NFKB1"));
    var texto;
    if (!quitadas.size) texto = "NFKB1 tiene " + red.porId.get("NFKB1").vecinas.length + " conexiones. Quítala, o haz clic en cualquier otra proteína.";
    else {
      texto = (quitadas.size === 1 ? "Sin " + Array.from(quitadas)[0] : "Sin " + quitadas.size + " proteínas") + " se pierden " + perdidas + " conexiones. ";
      texto += sueltas.length === 0 ? "Las otras " + (vivas.size - 1) + " siguen teniendo camino hasta TLR2."
        : sueltas.length + (sueltas.length === 1 ? " se queda sin camino hasta TLR2." : " se quedan sin camino hasta TLR2.");
    }
    $("cuenta").textContent = texto;
  }

  function alternar(id) {
    if (id === "TLR2") { $("cuenta").textContent = "TLR2 no se puede quitar: es el punto desde el que medimos."; return; }
    if (!quitadas.delete(id)) quitadas.add(id);
    antes = [];
    g.golpe(id);
    fichas();
    pintar();
  }

  // Cada proteína quitada queda a la vista, para devolverla con un clic.
  function fichas() {
    var todas = Array.from(quitadas).reverse(), b = d3.select("#quitadas").selectAll("button").data(todas.slice(0, 8), String);
    b.exit().remove();
    b.enter().append("button").attr("type", "button").attr("class", "boton quitada").attr("aria-label", function (id) { return "Devolver " + id; }).text(String)
      .on("click", function (e, id) { alternar(id); $("quitar-mayor").focus({ preventScroll: true }); })
      .on("pointerenter", function (e, id) { g.mirar(id); });
    d3.select("#quitadas").selectAll("button").order();
    d3.select("#quitadas").selectAll("span").data(todas.length > 8 ? [todas.length - 8] : []).join("span").text(function (n) { return "y " + n + " más"; }).raise();
  }

  $("quitar-nfkb1").addEventListener("click", function () { alternar("NFKB1"); });
  $("devolver").addEventListener("click", function () { 
    // Se puede deshacer: el mismo botón vuelve a quitar las que había.
    if (quitadas.size) { antes = Array.from(quitadas); antes.forEach(g.golpe); quitadas.clear(); }
    else { antes.forEach(function (id) { quitadas.add(id); g.golpe(id); }); antes = []; }
    fichas(); pintar();
  });
  $("quitar-mayor").addEventListener("click", function () {
    var mayor = Web.masConectada(red, quitadas);
    if (mayor) alternar(mayor.id);
  });
  Web.buscador($("quitar-otra"), { nodos: red.nodos.filter(function (n) { return n.id !== "TLR2"; }) }, {
    elegir: function (id) { if (!quitadas.has(id)) alternar(id); },
    valor: function () { return ""; },
    mirar: function (id) { pintar(id); g.mirar(id); }
  });

  return { dibujar: dibujar, cerrar: g.parar, abrir: function () { fichas(); g.arrancar(); g.tono(P.azul, P.blanco); g.mirar("NFKB1"); g.chispas(14); dibujar(); } };
};

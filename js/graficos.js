/* Gráficos de las franjas. Cada uno recibe (svg, datos, animar) y se dibuja al aparecer en pantalla (ver main.js). */
Web.graficos = (function () {
  var P = Web.PALETA;
  function lienzo(el, alto, texto) {
    var svg = d3.select(el);
    svg.selectAll("*").remove();
    svg.attr("viewBox", [0, 0, el.clientWidth, alto]).attr("role", "img").attr("aria-label", texto).style("height", alto + "px");
    return svg;
  }
  function tiempo(animar, ms) { return animar && !Web.sinMovimiento() ? ms : 0; }
  function abrirProteina(sel, id) { sel.style("cursor", "pointer").on("click", function (e, d) { location.hash = "#/red/" + id(d); }); }

  function ficha(n) { return [n.id, Web.minuscula(n.tipo) + ", " + Web.plural(n.vecinas.length, "conexión", "conexiones")]; }
  // Deja a plena vista solo lo que cumple la condición; null: todo.
  function solo(sel, cumple) { sel.classed("apagado", function (d) { return Boolean(cumple) && !cumple(d); }); }

  // Un punto por proteína, agrupadas por el lugar donde trabajan.
  function zonas(el, datos, animar) {
    var ZONAS = [["exterior", "Fuera de la célula"], ["membrana", "Membrana"], ["citoplasma", "Citoplasma"], ["nucleo", "Núcleo"], ["sin dato", "Sin dato"]];
    var w = el.clientWidth, s = w < 600 ? 22 : 30, porFila = Math.floor(w / s), tipos = Object.keys(Web.COLOR_TIPO), y = 0, puntos = [], titulos = [];
    ZONAS.forEach(function (z) {
      var lista = datos.red.nodos.filter(function (n) { return n.localizacion === z[0]; }).sort(function (a, b) { return tipos.indexOf(a.tipo) - tipos.indexOf(b.tipo); });
      titulos.push({ y: y + 18, texto: z[1], n: lista.length });
      lista.forEach(function (n, i) { puntos.push({ n: n, x: (i % porFila + 0.5) * s, y: y + 44 + Math.floor(i / porFila) * s }); });
      y += 44 + Math.ceil(lista.length / porFila) * s + 14;
    });
    var svg = lienzo(el, y, titulos.map(function (t) { return t.texto + ": " + t.n; }).join("; "));
    var t = svg.selectAll("text").data(titulos).join("text").attr("y", function (d) { return d.y; }).attr("font-weight", 600).attr("font-size", 18).text(function (d) { return d.texto; });
    t.append("tspan").attr("dx", 10).attr("font-weight", 400).text(function (d) { return d.n; });
    var c = svg.append("g").selectAll("circle").data(puntos).join("circle").attr("r", 0).attr("fill", function (d) { return Web.COLOR_TIPO[d.n.tipo]; })
      .attr("cx", w / 2).attr("cy", y / 2);
    c.attr("stroke", "currentColor").attr("stroke-opacity", 0.35);
    var soloTipo = function (t) { solo(c, t && function (d) { return d.n.tipo === t; }); };
    Web.apuntar(c, function (d) { return ficha(d.n); }, function (d) { soloTipo(d && d.n.tipo); });
    // Leyenda: al pasar por un tipo, solo se ven los suyos.
    var l = d3.select(el.parentNode).selectAll(".leyenda").data([0]).join("div").attr("class", "leyenda").selectAll("span")
      .data(tipos.filter(function (t) { return datos.red.nodos.some(function (n) { return n.tipo === t; }); })).join("span").text(Web.minuscula)
      .on("pointerenter", function (e, t) { soloTipo(t); }).on("pointerleave", function () { soloTipo(null); });
    l.append("i").style("background", function (t) { return Web.COLOR_TIPO[t]; }).lower();
    abrirProteina(c, function (d) { return d.n.id; });
    c.transition().duration(tiempo(animar, 900)).delay(function (d, i) { return tiempo(animar, i * 12); }).ease(d3.easeBackOut.overshoot(1.1))
      .attr("cx", function (d) { return d.x; }).attr("cy", function (d) { return d.y; }).attr("r", s * 0.36);
  }

  // Cuántas conexiones hay en cada nivel de confianza.
  function confianza(el, datos, animar) {
    var w = el.clientWidth, h = 384, base = h - 58, valores = datos.red.aristas.map(function (a) { return a.score; });
    var altas = valores.filter(function (v) { return v >= 0.7; }).length;
    var tramos = d3.bin().domain([0, 1]).thresholds(d3.range(1, 20).map(function (i) { return i / 20; }))(valores);
    var svg = lienzo(el, h, altas + " de " + valores.length + " conexiones tienen una confianza de 0,70 o más.");
    var x = d3.scaleLinear([0, 1], [0, w]), y = d3.scaleLinear([0, d3.max(tramos, function (t) { return t.length; })], [base, 40]);
    var barras = svg.append("g").selectAll("rect").data(tramos).join("rect");
    barras.attr("x", function (t) { return x(t.x0) + 2; }).attr("width", w / 20 - 4).attr("rx", 3)
      .attr("fill", function (t) { return t.x0 > 0.69 ? P.azul : P.medio; }).attr("fill-opacity", function (t) { return t.x0 > 0.69 ? 1 : 0.55; })
      .attr("y", base).attr("height", 0).transition().duration(tiempo(animar, 800)).delay(function (t, i) { return tiempo(animar, i * 35); })
      .attr("y", function (t) { return y(t.length); }).attr("height", function (t) { return base - y(t.length); });
    svg.append("g").selectAll("text").data(tramos).join("text").attr("x", function (t) { return (x(t.x0) + x(t.x1)) / 2; }).attr("y", function (t) { return y(t.length) - 7; })
      .attr("text-anchor", "middle").attr("font-size", w < 600 ? 11 : 14).text(function (t) { return t.length || ""; });
    var columnas = svg.append("g").selectAll("rect").data(tramos).join("rect").attr("x", function (t) { return x(t.x0); }).attr("width", w / 20).attr("height", base).attr("fill", "transparent");
    Web.apuntar(columnas, function (t) {
      return ["Confianza de " + Web.decimal(t.x0) + " a " + Web.decimal(t.x1), Web.plural(t.length, "conexión", "conexiones") + ", el " + Math.round(t.length / valores.length * 100) + " %"];
    }, function (t) { solo(barras, t && function (b) { return b === t; }); });
    [[0.4, "media"], [0.7, "alta"], [0.9, "muy alta"]].forEach(function (m) {
      svg.append("text").attr("x", x(m[0])).attr("y", h - 32).attr("font-size", 15).text(Web.decimal(m[0]) + (w < 600 ? "" : ", " + m[1]));
    });
    eje(svg, 0, 14, "conexiones");
    eje(svg, w, h - 6, "confianza, de 0 a 1", "end");
  }

  // Qué mide cada eje.
  function eje(svg, x, y, texto, ancla) { svg.append("text").attr("x", x).attr("y", y).attr("text-anchor", ancla || "start").attr("font-size", 14).text(texto); }

  // IL10 en el centro y sus conexiones: cuanto más cerca, más confianza.
  function vecinas(el, datos, animar) {
    var n = datos.red.porId.get("IL10"), w = el.clientWidth, h = Math.min(w, 560), R = h / 2 - 34, cx = w / 2, cy = h / 2;
    var lejos = d3.scaleLinear([1, 0.4], [R * 0.2, R]).clamp(true);
    var svg = lienzo(el, h, "Conexiones de IL10: " + n.vecinas.map(function (v) { return v.id + " " + Web.decimal(v.arista.score); }).join("; "));
    [0.4, 0.7, 0.9].forEach(function (s) {
      svg.append("circle").attr("cx", cx).attr("cy", cy).attr("r", lejos(s)).attr("fill", "none").attr("stroke", "currentColor").attr("stroke-opacity", 0.35).attr("stroke-dasharray", "3 5");
      svg.append("text").attr("x", cx + 5).attr("y", cy - lejos(s) - 5).attr("font-size", 13).attr("fill-opacity", 0.8).text(Web.decimal(s));
    });
    var puntos = n.vecinas.map(function (v, i) {
      var a = (i * 5 % n.vecinas.length + 0.5) / n.vecinas.length * 2 * Math.PI - Math.PI / 2;
      return { v: v, x: cx + Math.cos(a) * lejos(v.arista.score), y: cy + Math.sin(a) * lejos(v.arista.score) };
    });
    var espera = function (d, i) { return tiempo(animar, i * 90); };
    var lineas = svg.append("g").selectAll("line").data(puntos).join("line");
    lineas.attr("x1", cx).attr("y1", cy).attr("x2", cx).attr("y2", cy).attr("stroke", "currentColor")
      .attr("stroke-width", function (d) { return 1.5 + d.v.arista.fuentes.length * 1.5; }).attr("stroke-dasharray", function (d) { return d.v.arista.fuentes.length ? null : "5 6"; })
      .transition().duration(tiempo(animar, 700)).delay(espera).attr("x2", function (d) { return d.x; }).attr("y2", function (d) { return d.y; });
    var g = svg.append("g").selectAll("g").data(puntos).join("g").attr("transform", "translate(" + cx + "," + cy + ")");
    g.append("circle").attr("r", 13).attr("fill", function (d) { return Web.COLOR_TIPO[datos.red.porId.get(d.v.id).tipo]; }).attr("stroke", P.tinta).attr("stroke-width", 1.5);
    g.append("text").attr("y", -19).attr("text-anchor", "middle").attr("font-weight", 600).attr("font-size", 15).text(function (d) { return d.v.id; });
    g.insert("circle", "circle").attr("r", 26).attr("fill", "transparent");
    abrirProteina(g, function (d) { return d.v.id; });
    Web.apuntar(g, function (d) { return ["IL10 y " + d.v.id, "confianza " + Web.decimal(d.v.arista.score) + "; " + Web.textoFuentes(d.v.arista)]; },
      function (d) { var c = d && function (o) { return o === d; }; solo(g, c); solo(lineas, c); });
    g.transition().duration(tiempo(animar, 700)).delay(espera).attr("transform", function (d) { return "translate(" + d.x + "," + d.y + ")"; });
    svg.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 27).attr("fill", "currentColor");
    svg.append("text").attr("class", "inverso").attr("x", cx).attr("y", cy + 5).attr("text-anchor", "middle").attr("font-weight", 600).attr("font-size", 15).text("IL10");
  }

  // Las más conectadas.
  function conexiones(el, datos, animar) {
    var lista = datos.red.nodos.slice().sort(function (a, b) { return b.vecinas.length - a.vecinas.length; }).slice(0, 12);
    var w = el.clientWidth, paso = 42, x = d3.scaleLinear([0, lista[0].vecinas.length], [105, w - 30]);
    var svg = lienzo(el, lista.length * paso, lista.map(function (n) { return n.id + ": " + n.vecinas.length; }).join("; "));
    var g = svg.selectAll("g").data(lista).join("g").attr("transform", function (n, i) { return "translate(0," + (i + 0.5) * paso + ")"; });
    g.append("rect").attr("y", -paso / 2).attr("width", w).attr("height", paso).attr("fill", "transparent");
    g.append("text").attr("y", 6).attr("font-weight", 600).attr("font-size", 16).text(function (n) { return n.id; });
    var mover = function (s) { return s.transition().duration(tiempo(animar, 900)).delay(function (n, i) { return tiempo(animar, i * 70); }).ease(d3.easeCubicOut); };
    mover(g.append("line").attr("x1", 105).attr("x2", 105).attr("stroke", "currentColor").attr("stroke-width", 3)).attr("x2", function (n) { return x(n.vecinas.length); });
    var b = g.append("g").attr("transform", "translate(105,0)");
    b.append("circle").attr("r", 16).attr("fill", function (n) { return n.id === "TLR2" ? P.cielo : "#fff"; });
    b.append("text").attr("y", 5).attr("text-anchor", "middle").attr("font-weight", 600).attr("font-size", 14).style("fill", P.tinta).text(function (n) { return n.vecinas.length; });
    mover(b).attr("transform", function (n) { return "translate(" + x(n.vecinas.length) + ",0)"; });
    abrirProteina(g, function (n) { return n.id; });
    Web.apuntar(g, function (n) {
      var altas = n.vecinas.filter(function (v) { return v.arista.score >= 0.7; }).length;
      return [n.id, Web.minuscula(n.tipo) + "; " + altas + " de " + n.vecinas.length + " con confianza alta"];
    }, function (n) { solo(g, n && function (o) { return o === n; }); });
  }

  // Quitar de una en una las más conectadas: cuántas siguen teniendo camino hasta TLR2.
  function caida(el, datos, animar) {
    var red = datos.red, fuera = new Set(), total = Web.alcanzables(red, fuera).size - 1, serie = [{ k: 0, n: total }];
    while (fuera.size < 40) { var quien = Web.masConectada(red, fuera).id; fuera.add(quien); serie.push({ k: fuera.size, quien: quien, n: Web.alcanzables(red, fuera).size - 1 }); }
    var w = el.clientWidth, h = 400, x = d3.scaleLinear([0, 40], [38, w - 12]), y = d3.scaleLinear([0, 100], [h - 46, 40]), fin = serie[40];
    var svg = lienzo(el, h, "Sin quitar nada, " + total + " proteínas tienen camino hasta TLR2. Al quitar las 40 más conectadas lo conservan " + fin.n + ".");
    [0, 25, 50, 75, 100].forEach(function (v) {
      svg.append("line").attr("x1", 38).attr("x2", w - 12).attr("y1", y(v)).attr("y2", y(v)).attr("stroke", "currentColor").attr("stroke-opacity", 0.2);
      svg.append("text").attr("y", y(v) + 5).attr("font-size", 14).text(v);
    });
    [0, 10, 20, 30, 40].forEach(function (v) { svg.append("text").attr("x", x(v)).attr("y", h - 24).attr("text-anchor", v === 40 ? "end" : "middle").attr("font-size", 14).text(v); });
    svg.append("text").attr("x", (w + 38) / 2).attr("y", h - 3).attr("text-anchor", "middle").attr("font-size", 14).text("proteínas quitadas, de más a menos conectada");
    eje(svg, 0, 14, "proteínas");
    var quedan = function (d) { return total - d.k; }, px = function (d) { return x(d.k); };
    var recorte = svg.append("clipPath").attr("id", "recorte-caida").append("rect").attr("height", h).attr("width", 0);
    var g = svg.append("g").attr("clip-path", "url(#recorte-caida)");
    g.append("path").datum(serie).attr("fill", P.cielo).attr("fill-opacity", 0.35).attr("d", d3.area().x(px).y0(function (d) { return y(d.n); }).y1(function (d) { return y(quedan(d)); }));
    g.append("path").datum(serie).attr("fill", "none").attr("stroke", "currentColor").attr("stroke-dasharray", "4 6").attr("d", d3.line().x(px).y(function (d) { return y(quedan(d)); }));
    g.append("path").datum(serie).attr("fill", "none").attr("stroke", "currentColor").attr("stroke-width", 4).attr("d", d3.line().x(px).y(function (d) { return y(d.n); }));
    recorte.transition().duration(tiempo(animar, 2200)).attr("width", w);
    svg.append("text").attr("x", x(22)).attr("y", y(quedan({ k: 22 })) - 14).attr("font-size", 15).text("las que quedan");
    svg.append("text").attr("x", x(21)).attr("y", y(serie[21].n) + 30).attr("text-anchor", "end").attr("font-size", 15).attr("font-weight", 600).text("con camino a TLR2");
    var guia = svg.append("g").attr("class", "guia").style("opacity", 0);
    guia.append("line").attr("y1", 40).attr("y2", h - 46).attr("stroke", "currentColor").attr("stroke-width", 1.5);
    guia.selectAll("circle").data([0, 1]).join("circle").attr("r", 6).attr("fill", function (i) { return i ? "currentColor" : P.cielo; });
    svg.append("rect").attr("x", 30).attr("width", w - 30).attr("height", h).attr("fill", "transparent").style("cursor", "crosshair")
      .on("pointerenter pointermove", function (e) {
        var d = serie[Math.max(0, Math.min(40, Math.round(x.invert(d3.pointer(e)[0]))))], sin = quedan(d) - d.n;
        guia.style("opacity", 1).attr("transform", "translate(" + x(d.k) + ",0)");
        guia.selectAll("circle").attr("cy", function (i) { return y(i ? d.n : quedan(d)); });
        Web.apunte(e, d.k ? Web.plural(d.k, "quitada", "quitadas") + "; la última, " + d.quien : "Sin quitar ninguna", d.n + " con camino" + (sin ? ", " + sin + " sin él" : ""));
      })
      .on("pointerleave", function () { guia.style("opacity", 0); Web.apunte(null); });
  }

  // Quitar una sola: sus conexiones frente a las proteínas que deja sin camino.
  function golpe(el, datos, animar) {
    var red = datos.red, unidas = Web.alcanzables(red, new Set());
    var puntos = red.nodos.filter(function (n) { return n.id !== "TLR2" && unidas.has(n.id); }).map(function (n) {
      return { n: n, x: n.vecinas.length, y: unidas.size - 1 - Web.alcanzables(red, new Set([n.id])).size };
    });
    var dejan = puntos.filter(function (p) { return p.y > 0; }).sort(function (a, b) { return b.y - a.y || b.x - a.x; });
    var w = el.clientWidth, h = 350, maxY = Math.max(2, d3.max(puntos, function (p) { return p.y; }));
    var x = d3.scaleLinear([0, d3.max(puntos, function (p) { return p.x; }) + 1], [34, w - 20]), y = d3.scaleLinear([0, maxY], [h - 60, 64]);
    var svg = lienzo(el, h, dejan.length ? "Dejan a otras sin camino: " + dejan.map(function (p) { return p.n.id + " a " + p.y; }).join("; ") : "Ninguna deja a otra sin camino.");
    d3.range(maxY + 1).forEach(function (v) {
      svg.append("line").attr("x1", 30).attr("x2", w).attr("y1", y(v)).attr("y2", y(v)).attr("stroke", "currentColor").attr("stroke-opacity", 0.2);
      svg.append("text").attr("y", y(v) + 5).attr("font-size", 14).text(v);
    });
    x.ticks(5).forEach(function (v) { svg.append("text").attr("x", x(v)).attr("y", h - 26).attr("text-anchor", "middle").attr("font-size", 14).text(v); });
    svg.append("text").attr("x", w / 2).attr("y", h - 4).attr("text-anchor", "middle").attr("font-size", 14).text("conexiones que se pierden");
    eje(svg, 0, 14, "proteínas que se quedan sin camino");
    var c = svg.append("g").selectAll("circle").data(puntos).join("circle").attr("cx", function (p) { return x(p.x); }).attr("cy", y(0)).attr("r", 0)
      .attr("fill", function (p) { return p.y ? P.tinta : p.n.id === "NFKB1" ? P.azul : P.medio; }).attr("fill-opacity", function (p) { return p.y || p.n.id === "NFKB1" ? 1 : 0.4; });
    // Varias proteínas pueden caer en el mismo punto: el apunte las nombra todas.
    Web.apuntar(c, function (p) {
      var juntas = puntos.filter(function (o) { return o.x === p.x && o.y === p.y; }).map(function (o) { return o.n.id; });
      return [juntas.slice(0, 5).join(", ") + (juntas.length > 5 ? " y " + (juntas.length - 5) + " más" : ""),
        Web.plural(p.x, "conexión perdida", "conexiones perdidas") + "; " + (p.y ? Web.plural(p.y, "proteína", "proteínas") + " sin camino" : "ninguna sin camino")];
    }, function (p) { solo(c, p && function (o) { return o.x === p.x && o.y === p.y; }); });
    abrirProteina(c, function (p) { return p.n.id; });
    c.transition().duration(tiempo(animar, 900)).delay(function (p) { return tiempo(animar, p.x * 25); }).attr("r", 9).attr("cy", function (p) { return y(p.y); });
    svg.append("g").selectAll("text").data(dejan.concat(puntos.filter(function (p) { return p.n.id === "NFKB1"; }))).join("text").attr("font-weight", 600).attr("font-size", 14)
      .attr("text-anchor", function (p) { return x(p.x) > w - 60 ? "end" : "middle"; }).attr("x", function (p) { return x(p.x); }).attr("y", function (p) {
        // Cada etiqueta cercana que haya a la izquierda la sube un renglón.
        var suben = dejan.filter(function (o) { return o !== p && o.y === p.y && p.x > o.x && x(p.x) - x(o.x) < 60; }).length;
        return y(p.y) - 15 - suben * 18;
      }).text(function (p) { return p.n.id; });
  }

  // El área de cada círculo son las conexiones de cada fuente.
  function tamanos(el, datos, animar) {
    var f = datos.solapamiento.fuentes.slice().sort(function (a, b) { return b.aristas - a.aristas; });
    var w = el.clientWidth, estrecho = w < 600, max = f[0].aristas, R = estrecho ? w * 0.3 : Math.min(190, (w - 320) / 4.1);
    var r = function (d) { return Math.sqrt(d.aristas / max) * R; }, x = 0, y = 0;
    f.forEach(function (d) {
      if (estrecho) { var alto = Math.max(64, r(d) * 2 + 14); d.cx = R; d.cy = y + alto / 2; y += alto; }
      else { var ancho = Math.max(r(d) * 2, 130); d.cx = x + ancho / 2; d.cy = R * 2 - r(d) + 4; x += ancho + 40; }
    });
    var svg = lienzo(el, estrecho ? y : R * 2 + 90, f.map(function (d) { return d.fuente + ": " + Web.numero(d.aristas) + " conexiones y " + Web.numero(d.proteinas) + " proteínas"; }).join("; "));
    var g = svg.selectAll("g").data(f).join("g");
    Web.apuntar(g, function (d) { return [d.fuente, Web.numero(d.aristas) + " conexiones entre " + Web.numero(d.proteinas) + " proteínas"]; },
      function (d) { solo(g, d && function (o) { return o === d; }); });
    g.append("circle").attr("cx", function (d) { return d.cx; }).attr("cy", function (d) { return d.cy; }).attr("r", 0)
      .style("fill", function (d) { return d.fuente === "Cliente" ? "#fff" : Web.COLOR_FUENTE[d.fuente]; })
      .transition().duration(tiempo(animar, 1200)).delay(function (d, i) { return tiempo(animar, i * 180); }).ease(d3.easeBackOut.overshoot(1.2)).attr("r", r);
    var tx = function (d) { return estrecho ? R * 2 + 14 : d.cx; };
    var texto = g.append("text").attr("x", tx).attr("y", function (d) { return estrecho ? d.cy - 4 : R * 2 + 34; }).attr("text-anchor", estrecho ? "start" : "middle");
    texto.append("tspan").attr("font-weight", 600).attr("font-size", 19).text(function (d) { return d.fuente; });
    texto.append("tspan").attr("x", tx).attr("dy", 24).attr("font-size", 16).text(function (d) { return Web.numero(d.aristas); });
  }

  return { zonas: zonas, confianza: confianza, vecinas: vecinas, conexiones: conexiones, caida: caida, golpe: golpe, tamanos: tamanos };
})();

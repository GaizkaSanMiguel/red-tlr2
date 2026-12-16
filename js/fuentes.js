/* Apartado «Tres fuentes»: al elegir una combinación de fuentes, el globo enseña sus conexiones. */
Web.piezas.fuentes = function (datos) {
  var $ = Web.$, P = Web.PALETA, combis = datos.solapamiento.combinaciones_tlr2, g = Web.globo($("lienzo-globo-fuentes"), datos.red, {
    caja: function (w, h) {
      var t = document.querySelector("#v-fuentes .titular"), y = t.offsetTop + t.offsetHeight + 20, v = document.querySelector("#v-fuentes .vista");
      return [$("arriba").offsetLeft, y, $("lienzo-fuentes").getBoundingClientRect().left - $("arriba").offsetLeft - 28, Math.max(200, (v && v.offsetTop || h - 98) - 14 - y)];
    }
  });
  var n = function (d) { return d.n; }, elegida = 2, reloj = null, col = null, total = d3.sum(combis, n);
  var clave = function (f) { return f.filter(function (x) { return x !== "Solo cliente"; }).slice().sort().join("+"); };

  function ver(i) {
    elegida = i;
    var c = combis[i], suyas = clave(c.fuentes), dentro = new Set(), color = c.fuentes.length > 1 ? P.blanco : P.cielo, quien;
    datos.red.aristas.forEach(function (a) { if (clave(a.fuentes) === suyas) { dentro.add(a.source); dentro.add(a.target); } });
    g.estilo(function (p) { return dentro.has(p.id) ? { color: Web.COLOR_TIPO[p.tipo], escala: 1.25 } : { color: Web.COLOR_TIPO[p.tipo], alfa: 0.22, escala: 0.8 }; },
      function (a) { return clave(a.fuentes) === suyas ? { color: color, alfa: 0.85, ancho: 1.7 } : { color: P.medio, alfa: 0.03 }; });
    if (c.fuentes[0] === "Solo cliente") quien = "solo están en el fichero del cliente";
    else if (c.fuentes.length === 1) quien = "solo están en " + c.fuentes[0];
    else quien = "están a la vez en " + c.fuentes.slice(0, -1).join(", ") + " y " + c.fuentes[c.fuentes.length - 1];
    $("resumen-fuentes").textContent = c.n + " de las " + total + " conexiones " + quien + ".";
    if (col) col.classed("apagada", function (d, j) { return j !== i; });
  }
  function siguiente() { ver((elegida + 1) % combis.length); }
  function parar() { clearInterval(reloj); reloj = null; }

  function combinaciones() {
    var el = $("lienzo-fuentes"), w = el.clientWidth, h = el.clientHeight, estrecho = w < 600;
    var filas = ["STRING", "BioGRID", "SIGNOR", "Solo cliente"], sep = estrecho ? 34 : 40, izq = estrecho ? 100 : 130, base = h - sep * 4 - 14;
    var svg = d3.select(el).attr("viewBox", [0, 0, w, h]).attr("aria-label", "Conexiones según las fuentes que las recogen: " +
      combis.map(function (d) { return d.fuentes.join(" y ") + ", " + d.n; }).join("; "));
    svg.selectAll("*").remove();
    var x = d3.scaleBand(d3.range(combis.length), [izq, w]).paddingInner(0.14), m = x.bandwidth() / 2, y = d3.scaleLinear([0, d3.max(combis, n)], [base, 34]);
    var fy = function (f) { return base + sep * (filas.indexOf(f) + 0.75); }, ms = Web.sinMovimiento() ? 0 : 900;
    svg.append("g").selectAll("text").data(filas).join("text").attr("y", function (f) { return fy(f) + 6; }).attr("font-size", estrecho ? 15 : 18)
      .text(function (f) { return f === "Solo cliente" ? "solo cliente" : f; });
    col = svg.append("g").selectAll("g").data(combis).join("g").attr("class", "combi").attr("transform", function (d, i) { return "translate(" + x(i) + ",0)"; })
      .attr("tabindex", 0).attr("role", "button").attr("aria-label", function (d) { return d.fuentes.join(" y ") + ": " + d.n + " conexiones"; })
      .on("pointerenter click focus", function (e, d) { parar(); ver(combis.indexOf(d)); });     // en cuanto alguien elige una, deja de pasar sola a la siguiente
    col.append("rect").attr("width", x.bandwidth()).attr("height", h).attr("fill", "transparent");
    // Blanco: varias fuentes coinciden. Azul: solo una.
    col.append("rect").attr("width", x.bandwidth()).attr("rx", 4).attr("fill", function (d) { return d.fuentes.length > 1 ? "#fff" : P.medio; }).attr("y", base).attr("height", 0)
      .transition().duration(ms).delay(function (d, i) { return ms && i * 80; }).attr("y", function (d) { return y(d.n); }).attr("height", function (d) { return base - y(d.n); });
    col.append("text").attr("x", m).attr("y", function (d) { return y(d.n) - 10; }).attr("text-anchor", "middle").attr("font-size", estrecho ? 15 : 22).attr("font-weight", 600).text(n);
    col.selectAll(".hueco").data(filas).join("circle").attr("class", "hueco").attr("cx", m).attr("cy", fy).attr("r", 4).attr("fill", "#2f6f86");
    col.filter(function (d) { return d.fuentes.length > 1; }).append("line").attr("stroke", "#fff").attr("stroke-width", 2).attr("x1", m).attr("x2", m)
      .attr("y1", function (d) { return d3.min(d.fuentes, fy); }).attr("y2", function (d) { return d3.max(d.fuentes, fy); });
    col.each(function (d) {
      d3.select(this).append("g").selectAll("circle").data(d.fuentes).join("circle").attr("cx", m).attr("cy", fy).attr("r", estrecho ? 8 : 11)
        .style("fill", function (f) { return Web.COLOR_FUENTE[f]; });
    });
    ver(elegida);
  }
  function dibujar() {
    g.medir();
    var t = g.tamano();
    if (innerWidth < 768) g.colocar(); else g.encuadrar(t[0] * 0.21, t[1] * 0.585, Math.min(t[1] * 0.2, t[0] * 0.14));
    combinaciones();
  }
  return {
    dibujar: dibujar,
    cerrar: function () { parar(); g.parar(); },
    abrir: function () {
      elegida = 2; g.arrancar(); g.tono(P.noche, P.blanco); g.chispas(22); dibujar();
      if (!Web.sinMovimiento()) reloj = setInterval(siguiente, 2600);
    }
  };
};

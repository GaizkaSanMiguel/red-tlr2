/* Los dos apartados que aún esperan resultados. Enseñan el planteamiento, sin inventar datos. */
Web.piezas.nueva = function (datos) {
  var P = Web.PALETA, red = datos.red, g = Web.globo(Web.$("lienzo-nueva"), red, {});
  var cerca = red.porId.get("IL10").vecinas.map(function (v) { return v.id; });
  function dibujar() { g.medir(); g.colocar(0.62, 0.5, 0.32); }
  g.alPulsar = function (n) { if (n) location.hash = "#/red/" + n.id; };
  return {
    dibujar: dibujar,
    cerrar: g.parar,
    abrir: function () {
      g.arrancar(); g.tono(P.medio, P.tinta); g.anadir("IL10"); g.mirar("IL10"); g.latir("IL10"); g.chispas(8);
      g.nombrar(["IL10"].concat(cerca));
      g.estilo(function (n) {
        if (n.id === "IL10") return { color: P.tinta, alfa: 3, escala: 2.2 };
        return cerca.includes(n.id) ? { color: Web.COLOR_TIPO[n.tipo], alfa: 2, escala: 1.7, aro: 1 } : { color: Web.COLOR_TIPO[n.tipo], alfa: 0.4, escala: 0.8, aro: 0.6 };
      }, function (a) {
        return a.source === "IL10" || a.target === "IL10" ? { color: P.tinta, alfa: 1, ancho: 2 } : { color: P.blanco, alfa: 0.08 };
      });
      dibujar();
    }
  };
};

Web.piezas.protoqsar = function (datos) {
  var P = Web.PALETA, g = Web.globo(Web.$("lienzo-protoqsar"), datos.red, { plano: false }), reloj = null, i = 0;
  var lista = Array.from(document.querySelectorAll("#formas li"));
  function marco(i, n, a, b) {                       // i-ésimo de n puntos repartidos por un rectángulo
    var t = i / n * 4 * (a + b);
    if (t < 2 * a) return [-a + t, -b];
    if ((t -= 2 * a) < 2 * b) return [a, -b + t];
    if ((t -= 2 * b) < 2 * a) return [a - t, b];
    return [-a, b - (t - 2 * a)];
  }
  // Las mismas 98 proteínas dibujan una ventana, seis ventanas y una matriz de prioridades.
  var FORMAS = [Web.ventana, function (i) {
    var v = Math.min(5, Math.floor(i / 16)), p = marco(i - v * 16, i > 79 ? 18 : 16, 0.34, 0.26);
    return [p[0] + (v % 3 - 1) * 0.88, p[1] + (v < 3 ? -0.4 : 0.4)];
  }, function (i) {
    if (i < 60) return marco(i, 60, 0.95, 0.85);
    return i < 79 ? [-0.95 + (i - 59.5) / 19 * 1.9, 0] : [0, -0.85 + (i - 78.5) / 19 * 1.7];
  }];
  function cambiar() {
    g.aplanar(FORMAS[i]);
    lista.forEach(function (l, j) { l.classList.toggle("activa", j === i); });
    i = (i + 1) % FORMAS.length;
  }
  function dibujar() { g.medir(); g.colocar(0.7, 0.5, 0.33); }
  return {
    dibujar: dibujar,
    cerrar: function () { clearInterval(reloj); g.parar(); },
    abrir: function () {
      i = 0; g.arrancar(); g.tono(P.claro, P.tinta);
      g.estilo(function () { return { color: P.azul, escala: 1.1 }; }, function () { return { color: P.azul, alfa: 0 }; });
      dibujar(); cambiar();
      if (!Web.sinMovimiento()) reloj = setInterval(cambiar, 3200);
    }
  };
};

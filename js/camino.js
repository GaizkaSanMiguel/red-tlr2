/* Apartado «El camino»: se eligen dos proteínas, se calculan sus caminos y el globo enseña el elegido entero, numerado y por delante de todo lo demás; debajo, dónde trabaja cada proteína y qué apoya cada paso. */
Web.piezas.camino = function (datos) {
  var $ = Web.$, P = Web.PALETA, red = datos.red, conocidas = datos.rutas.rutas.filter(function (r) { return r.nota; }), rutas = [], actual = null, desde = "TLR2", hasta = "IL10", turno = 0;
  var g = Web.globo($("lienzo-globo-camino"), red, {});

  // --- Datos de un camino ---
  function tramos(r) {
    var junta = 1;
    return (r || actual).pasos.slice(1).map(function (b, j) {
      var a = (r || actual).pasos[j], dato = red.porId.get(a).vecinas.find(function (v) { return v.id === b; }).arista, antes = junta;
      junta *= dato.score;
      return { j: j, a: a, b: b, dato: dato, antes: antes, junta: junta };
    });
  }
  function fin(l) { return l[l.length - 1]; }
  // Con dos decimales, 0,997 parecería un 1: aquí van tres.
  function fino(x) { return x.toFixed(3).replace(".", ","); }
  function corto(r) { return r.nombre.split(",")[0]; }

  function escaso(x) { return x < 0.005 ? "< 0,01" : x >= 0.995 && x < 1 ? "> 0,99" : Web.decimal(x); }

  // --- Calcular caminos ---
  // Fiable: el que pierde menos confianza al multiplicar sus pasos. Corto: menos pasos y, si empatan, el más fiable.
  // Las conexiones no tienen dirección. Devuelve los pasos, o null si no se puede llegar.
  function buscarCamino(a, b, corto, vale) {
    var mejor = new Map([[a, [0, 0]]]), previo = {}, hechas = new Set();
    var menor = function (x, y) { return x[0] - y[0] || x[1] - y[1]; };
    for (;;) {
      var x = null;
      mejor.forEach(function (c, id) { if (!hechas.has(id) && (x === null || menor(c, mejor.get(x)) < 0)) x = id; });
      if (x === null) return null;
      if (x === b) break;
      hechas.add(x);
      red.porId.get(x).vecinas.forEach(function (v) {
        if (hechas.has(v.id) || (vale && !vale(v.arista))) return;
        var c = mejor.get(x), coste = -Math.log(Math.max(v.arista.score, 1e-9));
        var n = corto ? [c[0] + 1, c[1] + coste] : [c[0] + coste, c[1] + 1];
        if (!mejor.has(v.id) || menor(n, mejor.get(v.id)) < 0) { mejor.set(v.id, n); previo[v.id] = x; }
      });
    }
    var pasos = [b];
    while (pasos[0] !== a) pasos.unshift(previo[pasos[0]]);
    return pasos;
  }
  function calcular() {
    var fiable = buscarCamino(desde, hasta, false), lista = [];
    if (!fiable) return [];
    var sumar = function (nombre, pasos, extra) {
      var igual = pasos && lista.find(function (r) { return r.pasos && r.pasos.join() === pasos.join(); });
      if (igual) igual.nombre += nombre.replace("El más", " y más"); else lista.push(Object.assign({ nombre: nombre, pasos: pasos }, extra));
    };
    sumar("El más fiable", fiable);
    sumar("El más corto", buscarCamino(desde, hasta, true));
    sumar("El más confirmado", buscarCamino(desde, hasta, false, function (a) { return a.fuentes.length > 1; }));
    conocidas.forEach(function (r) { if (r.pasos[0] === desde && fin(r.pasos) === hasta) lista.push(r); });
    return lista;
  }

  // --- Elegir las dos proteínas ---
  function pareja(a, b) {
    desde = a; hasta = b;
    $("desde").value = a; $("hasta").value = b;
    rutas = a === b ? [] : calcular();
    listar();
    $("v-camino").classList.toggle("sin-camino", !rutas.length);
    if (rutas.length) { $("aviso-camino").hidden = true; elegir(rutas[0]); } else avisar();
    document.title = $("titulo-camino").textContent + document.title.slice(document.title.indexOf(" | "));
  }
  [["desde", function (id) { pareja(id, hasta); }, function () { return desde; }], ["hasta", function (id) { pareja(desde, id); }, function () { return hasta; }]].forEach(function (c) {
    Web.buscador($(c[0]), red, {
      todas: true, elegir: c[1], valor: c[2],
      mirar: function (id) {               // al recorrer la lista, el globo enseña cada una; al salir, sigue donde estaba
        if (id) { g.recorrer(null); g.mirar(id); g.nombrar([id, desde, hasta]); g.latir(id); } else if (actual) ver(); else avisar();
      }
    });
  });
  $("cambiar").addEventListener("click", function () { pareja(hasta, desde); });
  $("ver-conocida").addEventListener("click", function () { var r = conocidas[0]; pareja(r.pasos[0], fin(r.pasos)); elegir(r); });
  $("volver-ejemplo").addEventListener("click", function () { pareja("TLR2", "IL10"); });

  // Sin camino: se dice por qué y el globo enseña las dos, cada una con su grupo.
  function grupo(id) {
    var s = new Set([id]), cola = [id];
    while (cola.length) red.porId.get(cola.pop()).vecinas.forEach(function (v) { if (!s.has(v.id)) { s.add(v.id); cola.push(v.id); } });
    return s;
  }
  function avisar() {
    var misma = desde === hasta, A = grupo(desde), B = grupo(hasta), suelta = A.size <= B.size ? desde : hasta, otra = suelta === desde ? hasta : desde;
    var resto = Array.from(suelta === desde ? A : B).filter(function (x) { return x !== suelta; });
    actual = null; turno++; g.recorrer(null);
    $("titulo-camino").textContent = misma ? "Elige dos proteínas" : "De " + desde + " a " + hasta;
    $("tramo").textContent = misma ? "" : "Sin camino";
    $("paso").textContent = ""; d3.select("#cadena").selectAll("li").remove();
    $("aviso-titulo").textContent = misma ? "Has puesto " + desde + " dos veces" : "No hay camino entre " + desde + " y " + hasta;
    $("aviso-texto").textContent = misma ? "Cambia una de las dos para ver el camino que las une." :
      (resto.length ? "En esta red, " + suelta + " solo está unida a " + resto.join(" y ") + "," : "En esta red, " + suelta + " no tiene ninguna conexión,") + " así que no se puede llegar hasta " + otra + ". No significa que no exista: solo que no está en nuestros datos.";
    $("aviso-camino").hidden = false;
    g.estilo(function (n) {
      return n.id === desde || n.id === hasta ? { color: P.tinta, alfa: 3, escala: 2.2 } : !misma && resto.includes(n.id) ? { color: P.azul, alfa: 3, escala: 1.5 } : { color: Web.COLOR_TIPO[n.tipo], alfa: 0.8, escala: 0.85, aro: 0.9 };
    }, function (a) {
      return !misma && (a.source === suelta || a.target === suelta) ? { color: P.tinta, alfa: 3, ancho: 4 } : { color: P.blanco, alfa: 0.14 };
    });
    g.nombrar([desde, hasta].concat(misma ? [] : resto)); g.latir(suelta); g.mirar(misma ? desde : [desde, hasta]);
  }

  // --- Elegir camino: la lista grande junto al globo y la pequeña de cada gráfico van siempre a una ---
  var filas = d3.select(null), todas = filas;
  function listar() {
    d3.select("#elegir-camino").selectAll("button").remove();
    d3.selectAll(".rutas-mini").selectAll("button").remove();
    filas = d3.select("#elegir-camino").selectAll("button").data(rutas).join("button").attr("type", "button").attr("class", "ruta")
      .property("disabled", function (r) { return !r.pasos; });
    filas.append("b").text(corto);
    filas.append("span").text(function (r) {
      if (!r.pasos) return "no hay: haría falta que dos bases recogieran cada paso";
      return Web.plural(r.pasos.length - 1, "paso", "pasos") + (r.nota ? "; está incompleta" : r.nombre === "El más confirmado" ? ", todos en dos bases o más" : "");
    });
    var hay = filas.filter(function (r) { return r.pasos; }), valor = hay.append("em");
    valor.append("i").append("u").style("width", function (r) { return fin(tramos(r)).junta * 100 + "%"; });
    valor.append("span").text(function (r) { return escaso(fin(tramos(r)).junta); });
    todas = d3.selectAll(".rutas-mini").selectAll("button").data(rutas.filter(function (r) { return r.pasos; })).join("button").attr("type", "button").text(corto);
    [hay, todas].forEach(function (s) { s.on("click", function (e, r) { elegir(r); }); });
  }

  function elegir(r) {
    actual = r;
    [filas, todas].forEach(function (s) { s.attr("aria-pressed", function (x) { return x === actual; }); });
    $("titulo-camino").textContent = "De " + r.pasos[0] + " a " + fin(r.pasos);
    tabla();
    if ($("lienzo-camino").clientWidth) celula($("lienzo-camino"), datos, true);
    ver();
  }

  // --- Globo ---
  // El camino manda: el resto de la red se queda de fondo, muy suave.
  function ver() {
    var pasos = actual.pasos, n = pasos.length - 1;
    g.estilo(function (p) { return { color: Web.COLOR_TIPO[p.tipo], alfa: 0.85, escala: 0.85, aro: 0.9 }; }, function () { return { color: P.blanco, alfa: 0.12 }; });
    g.nombrar([]); g.latir(null);
    g.recorrer(pasos);
    encuadrar();
    $("tramo").textContent = Web.plural(n, "paso", "pasos") + ", fiabilidad " + fino(fin(tramos()).junta);
    // La misma numeración que en el globo; se va marcando a la vez.
    var li = d3.select("#cadena").selectAll("li").data(pasos, function (p, i) { return i + p; }).join(function (s) { var x = s.append("li"); x.append("i"); x.append("b"); return x; }).order().classed("ya", false);
    li.style("--c", function (p) { return Web.COLOR_TIPO[red.porId.get(p).tipo]; });
    li.select("i").text(function (p, i) { return i + 1; }); li.select("b").text(String);
    $("paso").textContent = actual.nota || "";
  }
  g.alAvanzar = function (encendida) { d3.select("#cadena").selectAll("li").classed("ya", function (p, i) { return encendida(i); }); };
  // El globo gira hasta donde el camino se ve más claro y se acerca para que llene el hueco libre.
  function encuadrar() {
    var v = g.enfocar(actual.pasos), t = g.tamano(), w = t[0], h = t[1], movil = innerWidth < 768, m = document.querySelector("#v-camino .mandos");
    var x0 = movil ? 34 : m.offsetLeft + m.offsetWidth + 70, x1 = w - (movil ? 34 : 130), y0 = movil ? 46 : 62, y1 = h - (movil ? 40 : 78);
    var vista = document.querySelector("#v-camino .vista"), base = movil ? w : h, medio = function (a, b, c) { return b < c ? Math.max(b, Math.min(c, a)) : (b + c) / 2; };
    // El mayor tamaño en el que caben el camino y el globo enteros, sin que ninguna proteína caiga bajo los botones.
    for (var r = base * 0.47; r > base * 0.3; r -= 3) {
      var borde = r * 1.09 + 4;
      var x = medio((x0 + x1) / 2 - (v.x[0] + v.x[1]) / 2 * r, movil ? borde : x0 + r * 0.9, w - (movil ? borde : 70 + r)), y = medio((y0 + y1) / 2 - (v.y[0] + v.y[1]) / 2 * r, borde, h - borde);
      var cabe = v.puntos.every(function (p) {
        var px = x + p[0] * r, py = y + p[1] * r;
        return px > x0 - 1 && px < x1 + 1 && py > y0 - 1 && py < y1 + 1 && (movil || px < vista.offsetLeft - 45 || py < vista.offsetTop - 50);
      });
      if (cabe) break;
    }
    g.encuadrar(x, y, r);
  }

  /* --- Corte de la célula ---
     «u» avanza por el camino y «v» entra en la célula. En horizontal, u es x y v es y; en el móvil, al revés. */
  function celula(el, d, animar) {
    if (!actual) return;
    // Con muchos pasos los nombres no caben en horizontal: se dibuja de arriba abajo, como en el móvil.
    var mio = ++turno, w = el.clientWidth, movil = w < 700 || (w - 280) / (actual.pasos.length - 1) < 96, pasos = actual.pasos, n = pasos.length, t = tramos();
    if (!w) return;
    var U = movil ? 110 + n * 72 : w, V = movil ? w : 560, h = movil ? U : V;
    var pt = function (u, v) { return movil ? [v, u] : [u, v]; };
    var comba = function (u) { return Math.pow((u - U / 2) / (U / 2), 2) * V * (movil ? 0.05 : 0.075); };      // la célula es redonda
    var HONDO = movil ? { exterior: 0.13, membrana: 0.335, citoplasma: 0.55, nucleo: 0.83 } : { exterior: 0.15, membrana: 0.32, citoplasma: 0.535, nucleo: 0.82 };
    var nucleoDesde = movil ? 0.7 : 0.685;
    var hondo = function (z, u) { return HONDO[z] * V + comba(u); };
    var us = d3.scalePoint(d3.range(n), movil ? [96, U - 40] : [210, U - 70]);
    // Dentro de una misma zona, una arriba y otra abajo: así no se tapan.
    var sitio = pasos.map(function (id, j) {
      var z = red.porId.get(id).localizacion, lado = (j % 2 ? 1 : -1) * V * { citoplasma: movil ? 0.06 : 0.055, nucleo: movil ? 0.05 : 0.035, exterior: 0.025, membrana: 0 }[z];
      return pt(us(j), hondo(z, us(j)) + lado);
    });

    var svg = d3.select(el).attr("viewBox", [0, 0, w, h]).style("height", h + "px").attr("role", "img")
      .attr("aria-label", "Corte de la célula. " + pasos.map(function (id, j) { return (j + 1) + ", " + id + ": " + Web.ZONA[red.porId.get(id).localizacion]; }).join("; "));
    svg.selectAll("*").remove();

    // Fondo: citoplasma, núcleo y la doble capa de la membrana.
    var borde = function (f) { return d3.range(0, U + 1, U / 40).map(function (u) { return pt(u, f * V + comba(u)); }); };
    var relleno = function (f) { return d3.line()(borde(f).concat([pt(U, V), pt(0, V)])) + "Z"; };
    svg.append("path").attr("d", relleno(HONDO.membrana)).attr("fill", "#cdeaf1");
    svg.append("path").attr("d", relleno(nucleoDesde)).attr("fill", "#a3d6e3");
    svg.append("path").attr("d", d3.line()(borde(nucleoDesde))).attr("fill", "none").attr("stroke", P.azul).attr("stroke-width", 2).attr("stroke-dasharray", "14 7");
    var lipidos = d3.range(movil ? 42 : 7, U, 14), grosor = movil ? 9 : 13;
    svg.append("path").attr("stroke", P.medio).attr("stroke-width", 1.5).attr("d", lipidos.map(function (u) {
      var m = HONDO.membrana * V + comba(u); return "M" + pt(u, m - grosor) + "L" + pt(u, m + grosor);
    }).join(""));
    svg.append("g").attr("fill", P.medio).selectAll("circle").data(lipidos.concat(lipidos)).join("circle").attr("r", 5)
      .each(function (u, k) { var p = pt(u, HONDO.membrana * V + comba(u) + (k < lipidos.length ? -grosor : grosor)); d3.select(this).attr("cx", p[0]).attr("cy", p[1]); });
    var ZONAS = [["exterior", "Fuera"], ["membrana", "Membrana"], ["citoplasma", "Citoplasma"], ["nucleo", "Núcleo"]];
    svg.append("g").selectAll("text").data(ZONAS).join("text").attr("font-size", movil ? 13 : 17).attr("font-weight", 600).attr("text-anchor", movil ? "middle" : "start")
      .attr("x", function (z) { return movil ? HONDO[z[0]] * V + comba(20) : 24; })
      .attr("y", function (z) { return movil ? 26 : hondo(z[0], 24) + (z[0] === "membrana" ? -grosor - 24 : 6); })
      .text(function (z) { return z[0] === "exterior" && !movil ? "Fuera de la célula" : z[1]; });

    // Otros sitios donde UniProt sitúa la misma proteína.
    var otros = [];
    pasos.forEach(function (id, j) {
      var nodo = red.porId.get(id);
      nodo.localizaciones.map(function (l) { return l === "secretada" ? "exterior" : l; }).forEach(function (z) {
        if (z !== nodo.localizacion) otros.push({ id: id, de: sitio[j], a: pt(us(j), hondo(z, us(j))) });
      });
    });
    var ecos = svg.append("g").selectAll("g").data(otros).join("g");
    ecos.append("line").attr("x1", function (o) { return o.de[0]; }).attr("y1", function (o) { return o.de[1]; }).attr("x2", function (o) { return o.a[0]; }).attr("y2", function (o) { return o.a[1]; })
      .attr("stroke", P.azul).attr("stroke-width", 1.5).attr("stroke-dasharray", "2 5");
    ecos.append("circle").attr("cx", function (o) { return o.a[0]; }).attr("cy", function (o) { return o.a[1]; }).attr("r", movil ? 6 : 8).attr("fill", "#fff").attr("stroke", P.azul).attr("stroke-width", 2);

    // Conexiones: curvas suaves, más gruesas cuantas más fuentes.
    var curva = (movil ? d3.linkVertical() : d3.linkHorizontal()).source(function (x) { return sitio[x.j]; }).target(function (x) { return sitio[x.j + 1]; });
    var trazos = svg.append("g").attr("fill", "none").selectAll("path").data(t).join("path").attr("d", curva).attr("stroke", P.tinta)
      .attr("stroke-width", function (x) { return 3.2 + x.dato.fuentes.length * 1.8; }).attr("stroke-linecap", "round")
      .attr("stroke-dasharray", function (x) { return x.dato.fuentes.length ? null : "3 9"; });
    var viajero = svg.append("circle").attr("r", 8).attr("fill", "#fff").attr("stroke", P.tinta).attr("stroke-width", 2.5).style("opacity", 0);
    // Un trazo ancho e invisible encima de cada línea hace fácil apuntar a ella.
    var anchos = svg.append("g").attr("fill", "none").selectAll("path").data(t).join("path").attr("d", curva).attr("stroke", "transparent").attr("stroke-width", 28);

    var r = movil ? 14 : 20, nodos = svg.append("g").selectAll("g").data(pasos).join("g").attr("transform", function (p, j) { return "translate(" + sitio[j] + ")"; });
    nodos.append("circle").attr("r", r).attr("fill", P.azul).attr("stroke", "#fff").attr("stroke-width", 3);
    nodos.append("text").attr("y", movil ? 5 : 6).attr("text-anchor", "middle").attr("font-weight", 600).attr("font-size", movil ? 14 : 17).style("fill", "#fff").text(function (p, j) { return j + 1; });
    nodos.append("text").attr("y", -r - 9).attr("text-anchor", "middle").attr("font-weight", 600).attr("font-size", movil ? 15 : 19)
      .attr("paint-order", "stroke").attr("stroke", "#f4fbfc").attr("stroke-width", 5).attr("stroke-linejoin", "round").text(String);

    Web.apuntar(anchos, function (x) { return [x.a + " → " + x.b, "confianza " + fino(x.dato.score) + "; " + Web.textoFuentes(x.dato)]; }, function (x) {
      trazos.classed("apagado", function (y) { return x && y !== x; });
      nodos.classed("apagado", function (p) { return x && p !== x.a && p !== x.b; });
    });
    Web.apuntar(nodos, function (p) {
      var m = red.porId.get(p);
      return [p, Web.minuscula(m.tipo === "Otra" ? "otro tipo de proteína" : m.tipo) + "; " + m.localizaciones.map(function (l) { return Web.ZONA[l]; }).join(", ")];
    }, function (p) { ecos.classed("apagado", function (o) { return p && o.id !== p; }); });
    nodos.style("cursor", "pointer").on("click", function (e, p) { location.hash = "#/red/" + p; });

    if (animar && !Web.sinMovimiento()) recorrer(mio, trazos, nodos, viajero);
  }
  // Al aparecer, el camino se va dibujando de proteína en proteína.
  async function recorrer(mio, trazos, nodos, viajero) {
    var lineas = trazos.nodes(), puntos = nodos.nodes();
    d3.selectAll(lineas.concat(puntos.slice(1))).style("opacity", 0);
    for (var j = 0; j < lineas.length; j++) {
      var l = lineas[j], largo = l.getTotalLength();
      d3.select(l).transition().duration(420).style("opacity", 1);
      await viajero.style("opacity", 1).transition().duration(520).ease(d3.easeCubicInOut).attrTween("transform", function () {
        return function (u) { var p = l.getPointAtLength(largo * u); return "translate(" + p.x + "," + p.y + ")"; };
      }).end().catch(function () {});
      if (mio !== turno) return;      // se ha cambiado de camino, de tamaño o de apartado
      d3.select(puntos[j + 1]).transition().duration(200).style("opacity", 1);
    }
    viajero.transition().style("opacity", 0);
    d3.selectAll(lineas.concat(puntos)).transition().delay(450).duration(0).style("opacity", null);      // deja mandar al ratón
  }
  Web.graficos.celula = celula;

  // --- Qué apoya cada paso ---
  function tabla() {
    var t = tramos(), FUENTES = ["STRING", "BioGRID", "SIGNOR"], debil = d3.least(t, function (x) { return x.dato.score; });
    var tres = t.filter(function (x) { return x.dato.fuentes.length === 3; }).length;
    d3.select("#resumen-camino").selectAll("div").data([
      [escaso(fin(t).junta), "fiabilidad de todo el camino"],
      [tres + " de " + t.length, "pasos que confirman las tres bases"],
      [fino(debil.dato.score), "el paso más débil: " + debil.a + " → " + debil.b]
    ]).join(function (s) { var x = s.append("div"); x.append("dt"); x.append("dd"); return x; }).each(function (d) {
      d3.select(this).select("dd").text(d[0]); d3.select(this).select("dt").text(d[1]);
    });

    var fila = d3.select("#tabla-pasos tbody").selectAll("tr").data(t).join("tr").classed("debil", function (x) { return x === debil; });
    fila.selectAll("*").remove();
    var paso = fila.append("th").attr("scope", "row");
    paso.append("i").text(function (x) { return x.j + 1; });
    paso.append("span").text(function (x) { return x.a + " → " + x.b; });
    var c = fila.append("td").attr("class", "regla").append("div");
    c.append("i").style("--v", function (x) { return x.dato.score; });
    c.append("b").text(function (x) { return fino(x.dato.score); });
    FUENTES.forEach(function (f) {
      fila.append("td").attr("class", function (x) { return "base" + (x.dato.fuentes.includes(f) ? " si" : ""); }).attr("data-fuente", f)
        .append("span").attr("class", "visually-hidden").text(function (x) { return x.dato.fuentes.includes(f) ? "sí" : "no"; });
    });
    // Lo que queda de fiabilidad después de cada paso; en claro, lo que se pierde en él.
    var q = fila.append("td").attr("class", "queda").append("div");
    q.append("i").style("--v", function (x) { return x.junta; }).style("--antes", function (x) { return x.antes; });
    q.append("b").text(function (x) { return fino(x.junta); });
    Web.apuntar(fila, function (x) {
      return [x.a + " → " + x.b, x.dato.fuentes.length ? "lo recogen: " + x.dato.fuentes.join(", ") : "solo está en el fichero del cliente"];
    });
  }

  function dibujar() { g.medir(); if (actual) encuadrar(); else if (innerWidth < 768) g.colocar(0.5, 0.5, 0.39); else g.colocar(0.69, 0.48, 0.39); }
  return {
    dibujar: dibujar,
    abrir: function () { g.arrancar(); g.tono(P.cielo, P.tinta); dibujar(); if (actual) elegir(actual); else pareja(desde, hasta); },
    cerrar: function () { turno++; g.parar(); }
  };
};

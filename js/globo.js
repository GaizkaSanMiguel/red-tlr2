/* La célula como un globo. La distancia al centro de cada proteína es su localización:
   núcleo (centro), citoplasma (interior), membrana (superficie) y fuera de la célula (en órbita). */

// Calcula una sola vez la posición de cada proteína y sus vecinas. Todas las piezas usan las mismas.
Web.preparar = function (red) {
  var CAPA = { nucleo: [0.08, 0.27], citoplasma: [0.48, 0.76], "sin dato": [0.48, 0.76], membrana: [1, 1], exterior: [1.17, 1.32] };
  var nodos = red.nodos.map(function (n) { return Object.assign({}, n); });
  var porId = new Map(nodos.map(function (n) { return [n.id, n]; }));
  nodos.forEach(function (n) { n.vecinas = []; });
  red.aristas.forEach(function (a) {
    a.a = porId.get(a.source); a.b = porId.get(a.target);
    a.a.vecinas.push({ id: a.target, arista: a });
    a.b.vecinas.push({ id: a.source, arista: a });
  });
  nodos.forEach(function (n, i) {
    n.vecinas.sort(function (p, q) { return q.arista.score - p.arista.score; });
    var capa = CAPA[n.localizacion];
    n.capa = capa[0] + (capa[1] - capa[0]) * ((i * 0.382) % 1);
    // Reparto inicial uniforme sobre la esfera (espiral de Fibonacci).
    var y = 1 - 2 * (i + 0.5) / nodos.length, r = Math.sqrt(1 - y * y), t = i * 2.39996;
    n.p = [Math.cos(t) * r * n.capa, y * n.capa, Math.sin(t) * r * n.capa];
    n.v = [0, 0, 0];
  });
  // Simulación corta y siempre igual: las conectadas se acercan, todas se repelen y nadie sale de su capa.
  for (var paso = 0; paso < 220; paso++) {
    var fuerza = 1 - paso / 220;
    nodos.forEach(function (n, i) {
      for (var j = i + 1; j < nodos.length; j++) {
        var m = nodos[j], x = n.p[0] - m.p[0], y = n.p[1] - m.p[1], z = n.p[2] - m.p[2];
        var f = 0.0011 / Math.max(0.004, x * x + y * y + z * z);
        n.v[0] += x * f; n.v[1] += y * f; n.v[2] += z * f;
        m.v[0] -= x * f; m.v[1] -= y * f; m.v[2] -= z * f;
      }
    });
    red.aristas.forEach(function (a) {
      for (var e = 0; e < 3; e++) { var d = (a.b.p[e] - a.a.p[e]) * a.score * 0.0025; a.a.v[e] += d; a.b.v[e] -= d; }
    });
    nodos.forEach(function (n) {
      for (var e = 0; e < 3; e++) { n.p[e] += n.v[e] * fuerza; n.v[e] *= 0.6; }
      var l = Math.hypot(n.p[0], n.p[1], n.p[2]) || 1;
      for (e = 0; e < 3; e++) n.p[e] *= n.capa / l;
    });
  }
  // Vista 2D: una franja por zona. Dentro de cada una, las proteínas se ordenan para quedar cerca de sus vecinas.
  red.franjas = [["exterior", "Fuera de la célula"], ["membrana", "Membrana"], ["citoplasma", "Citoplasma"], ["nucleo", "Núcleo"], ["sin dato", "Sin dato"]].map(function (z) {
    return { nombre: z[1], nodos: nodos.filter(function (n) { return n.localizacion === z[0]; }) };
  }).filter(function (f) { return f.nodos.length; });
  var repartir = function (f) { f.nodos.forEach(function (n, i) { n.u = (i + 0.5) / f.nodos.length; }); };
  red.franjas.forEach(repartir);
  for (paso = 0; paso < 40; paso++) red.franjas.forEach(function (f) {
    f.nodos.forEach(function (n) {
      n.media = (n.u * 0.3 + d3.sum(n.vecinas, function (v) { return porId.get(v.id).u * v.arista.score; })) / (0.3 + d3.sum(n.vecinas, function (v) { return v.arista.score; }));
    });
    f.nodos.sort(function (a, b) { return a.media - b.media; });
    repartir(f);
  });
  // Vista 2D con la célula: dentro de cada parte se intercambian sitios mientras las conexiones se acorten.
  var partesCelula = red.franjas.filter(function (f) { return f.nombre !== "Sin dato"; }), sitioDe = function (z, i, n) {
    var t = (i + 0.5) / n * 2 * Math.PI, r = z === "exterior" ? 1.2 : z === "membrana" ? 1 : z === "citoplasma" ? (i % 2 ? 0.8 : 0.62) : i ? 0.22 : 0;
    if (z === "nucleo") t = (i - 1) / (n - 1) * 2 * Math.PI;
    return [Math.cos(t) * r, Math.sin(t) * r];
  };
  partesCelula.forEach(function (f) { f.nodos.forEach(function (n, i) { n.lugar = i; n.c = sitioDe(n.localizacion, i, f.nodos.length); }); });
  var coste = function (n, c, m) { return d3.sum(n.vecinas, function (v) { var o = porId.get(v.id); return o === m || !o.c ? 0 : v.arista.score * Math.hypot(c[0] - o.c[0], c[1] - o.c[1]); }); };
  for (paso = 0; paso < 8; paso++) partesCelula.forEach(function (f) {
    for (var i = 0; i < f.nodos.length; i++) for (var j = i + 1; j < f.nodos.length; j++) {
      var a = f.nodos[i], b = f.nodos[j];
      if (coste(a, b.c, b) + coste(b, a.c, a) < coste(a, a.c, b) + coste(b, b.c, a) - 1e-6) { var c = a.c, l = a.lugar; a.c = b.c; a.lugar = b.lugar; b.c = c; b.lugar = l; }
    }
  });
  red.nodos = nodos; red.porId = porId;
};

// Vista elegida, la misma en todos los apartados. Se recuerda en la siguiente visita si el navegador lo permite.
Web.vista = "3D";
try { if (localStorage.getItem("vista") === "2D") Web.vista = "2D"; } catch (e) { /* sin memoria */ }
Web.cambiarVista = function (v) {
  Web.vista = v;
  try { localStorage.setItem("vista", v); } catch (e) { /* sin memoria */ }
  Web.medir("select_content", { content_type: "vista", content_id: v });
  dispatchEvent(new Event("vista"));
};

/* Crea un globo en un <canvas>. Lo que se ve se cambia con estilo(), nombrar(), mirar() y encuadrar();
   el propio globo se encarga de pasar suavemente de un estado al siguiente. */
Web.globo = function (lienzo, red, opciones) {
  var ctx = lienzo.getContext("2d"), w = 0, h = 0, marcha = null, ahora = 0, inicio = 0;
  // Si el apartado no dice otra cosa, pulsar una proteína lleva a su ficha.
  var g = { alPasar: null, alPulsar: function (n) { if (n) location.hash = "#/red/" + n.id; }, zoom: 1 };
  // Lo que se lee junto al ratón; null: nada (la portada lo escribe arriba).
  var apunte = opciones.apunte !== undefined ? opciones.apunte : function (n) { return Web.minuscula(n.tipo) + ", " + Web.plural(n.vecinas.length, "conexión", "conexiones"); };
  // Empieza con el mismo giro y tamaño que tenía el último globo: así la portada y las piezas parecen uno solo.
  var cam = Object.assign({ yaw: 0.4, pitch: -0.25, x: 0, y: 0, r: 0 }, Web.camara);
  var meta = { x: 0, y: 0, r: 100 }, objetivo = null, vuelo = 0, plano = 0, metaPlano = 0, oculto = 0, metaOculto = 0;
  var tinta = [5, 43, 56], metaTinta = tinta.slice(), nombres = [], fondo = "#fff", ruta = null, extra = null, nacer = 1, nacido = -1, brote = 1, alFinal = null;
  var nodos = red.nodos.map(function (n, i) {
    return { n: n, i: i, color: [90, 165, 195], alfa: 0, escala: 1, hueco: 0, aro: 0, m: { color: [90, 165, 195], alfa: 1, escala: 1, hueco: 0, aro: 0 }, q: [0, 0, 0], plana: [0, 0], s: null, sm: [0, 0], o: [0, 0], v: [0, 0] };
  });
  var deId = new Map(nodos.map(function (d) { return [d.n.id, d]; }));
  var aristas = red.aristas.map(function (a) {
    return { dato: a, a: deId.get(a.source), b: deId.get(a.target), color: [90, 165, 195], alfa: 0, ancho: 1, m: { color: [90, 165, 195], alfa: 0.2, ancho: 1 } };
  });

  var rgb = function (c) { c = d3.rgb(c); return [c.r, c.g, c.b]; };
  var css = function (c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + a.toFixed(3) + ")"; };
  function acercar(o, m, k) {
    for (var c in m) {
      if (c === "color") for (var e = 0; e < 3; e++) o.color[e] += (m.color[e] - o.color[e]) * k;
      else o[c] += (m[c] - o[c]) * k;
    }
  }

  // --- Geometría ---
  var cy, sy, cp, sp;
  function girar(p) {       // gira según la cámara y proyecta con algo de perspectiva
    var x = p[0] * cy + p[2] * sy, z = -p[0] * sy + p[2] * cy, y = p[1] * cp - z * sp;
    z = p[1] * sp + z * cp;
    var f = 4 / (4 - z);
    return [cam.x + x * f * cam.r, cam.y + y * f * cam.r, z, f];
  }
  var CIRCULOS = [];        // paralelos y meridianos del globo
  [-60, -30, 0, 30, 60].forEach(function (lat) {
    var a = lat * Math.PI / 180;
    CIRCULOS.push(d3.range(49).map(function (i) { var t = i / 24 * Math.PI; return [Math.cos(a) * Math.cos(t), Math.sin(a), Math.cos(a) * Math.sin(t)]; }));
  });
  d3.range(6).forEach(function (m) {
    var b = m / 6 * Math.PI;
    CIRCULOS.push(d3.range(49).map(function (i) { var t = i / 24 * Math.PI; return [Math.cos(t) * Math.cos(b), Math.sin(t), Math.cos(t) * Math.sin(b)]; }));
  });

  // --- Vista 2D ---
  // dos: 0 es el globo y 1 el plano. caja: el hueco libre del apartado. celda: el sitio de cada proteína.
  var dos = 0, metaDos = 0, escena = lienzo.closest(".escena"), conPlano = Boolean(escena) && opciones.plano !== false;
  var pintor = conPlano ? Web.pintorCelula(ctx) : null, cel = conPlano && Web.celula ? 1 : 0, metaCel = cel, forma = null, tira = null;
  var lado = 0, caja = null, celda = [0, 0], bandas = [], lupa = 1, mueve = [0, 0], puesto = null;
  function hueco() {
    if (innerWidth < 768) return [10, 8, w - 20, h - 16];
    if (opciones.caja) return opciones.caja(w, h);
    var t = escena.querySelector(".titular"), m = escena.querySelector(".mandos"), ficha = escena.querySelector(".ficha:not([hidden])"), v = escena.querySelector(".vista");
    var x = ficha ? 24 : t.offsetLeft + t.offsetWidth + 28, abajo = h - 100;
    if (m) { if (m.offsetWidth > w * 0.6) abajo = m.offsetTop - 12; else x = Math.max(x, m.offsetLeft + m.offsetWidth + 44); }
    if (v && v.offsetTop) abajo = Math.min(abajo, v.offsetTop - 14);      // ni la pista ni los botones pisan el plano
    return [x, 10, (ficha ? ficha.offsetLeft - 28 : w - 66) - x, Math.max(260, abajo - 10)];
  }
  function colocarPlano() {
    if (!conPlano || !w) return;
    caja = hueco();
    var orilla = w < 600 ? 12 : 26, mejor = null;
    // Cada zona es un carril aparte. Si hay ancho, su nombre va en una columna a la izquierda; si no, encima.
    lado = caja[2] >= 480 ? 112 : 0;
    var ancho = caja[2] - lado - orilla * 2, alto = lado ? 7 : 28, pie = lado ? 4 : 2, aire = lado ? Math.max(8, Math.min(16, caja[3] * 0.028)) : 14;
    var libre = caja[3] - red.franjas.length * (alto + pie) - (red.franjas.length - 1) * aire;
    // Prueba cuántas columnas dejan más sitio a cada proteína.
    for (var col = 4; col < 34; col++) {
      var filas = d3.sum(red.franjas, function (f) { return Math.ceil(f.nodos.length / col); }), cw = ancho / col, ch = libre / filas, v = Math.min(cw / 1.65, ch);
      if (!mejor || v > mejor.v) mejor = { v: v, col: col, ch: ch, cw: cw };
    }
    celda = [mejor.cw, mejor.ch]; bandas = [];
    var y = caja[1];
    red.franjas.forEach(function (f, k) {
      var filas = Math.ceil(f.nodos.length / mejor.col), cols = Math.ceil(f.nodos.length / filas), cw = ancho / cols;
      bandas.push({ y: y, h: alto + filas * mejor.ch + pie, nombre: f.nombre, k: k, n: f.nodos.length, sin: f.nombre === "Sin dato" });
      f.nodos.forEach(function (n, i) {
        var fila = i % filas, d = deId.get(n.id);
        d.sm = [caja[0] + lado + orilla + (Math.floor(i / filas) + 0.5 + (filas > 1 ? (fila % 2 ? 0.16 : -0.16) : 0)) * cw, y + alto + (fila + 0.36) * mejor.ch];
        if (!d.s || dos < 0.02) d.s = d.sm.slice();
      });
      y += alto + filas * mejor.ch + pie + aire;
    });
    // Con la célula, cada proteína va a su parte; las que no tienen dato quedan aparte, en una tira debajo.
    var alta = lado ? 42 : 66, sueltas = red.franjas.find(function (f) { return f.nombre === "Sin dato"; });
    tira = sueltas ? { y: caja[1] + caja[3] - alta, h: alta, nombre: "Sin dato", k: 4, n: sueltas.nodos.length, sin: true } : null;
    forma = pintor.forma(caja[0] + lado, caja[1], caja[2] - lado, caja[3] - (tira ? alta + 8 : 0));
    if (!metaCel) return;
    var sep = forma.borde.largo / 45;
    celda = [sep * 1.35, Math.max(30, sep)];
    red.franjas.forEach(function (f) {
      f.nodos.forEach(function (n, i) {
        deId.get(n.id).sm = f === sueltas ? [caja[0] + lado + orilla + (i + 0.5) / f.nodos.length * ancho, tira.y + (lado ? alta * 0.4 : 38)] : forma.sitio(n.localizacion, n.lugar, f.nodos.length);
      });
    });
  }
  function ampliar(x, y) {                // acercar y mover el plano
    var mx = caja[0] + caja[2] / 2, my = caja[1] + caja[3] / 2;
    return [mx + (x - mx) * lupa + mueve[0], my + (y - my) * lupa + mueve[1]];
  }
  function mover(dx, dy) {
    var tx = (g.zoom - 1) * caja[2] / 2, ty = (g.zoom - 1) * caja[3] / 2;
    mueve = [Math.max(-tx, Math.min(tx, mueve[0] + dx)), Math.max(-ty, Math.min(ty, mueve[1] + dy))];
  }
  // Los carriles: de fuera adentro, cada vez más marcados. «Sin dato» no es una zona y va con borde discontinuo.
  function suelo(visible, lista) {
    if (visible < 0.01) return;
    lista.forEach(function (b) {
      var p = ampliar(caja[0], b.y), q = ampliar(caja[0] + caja[2], b.y + b.h), x = Math.max(caja[0], p[0]);
      var claro = tinta[0] > 128, fuerza = b.sin ? 0 : (claro ? 0.07 : 0.06) + b.k * (claro ? 0.05 : 0.045);
      ctx.beginPath(); ctx.roundRect(p[0], p[1], q[0] - p[0], q[1] - p[1], 12);
      ctx.fillStyle = css(tinta, fuerza * visible); ctx.fill();
      if (b.sin) ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.5; ctx.strokeStyle = css(tinta, 0.42 * visible); ctx.stroke(); ctx.setLineDash([]);
      if (lado) { ctx.beginPath(); ctx.moveTo(x + lado, p[1]); ctx.lineTo(x + lado, q[1]); ctx.strokeStyle = css(tinta, 0.25 * visible); ctx.stroke(); }
    });
  }
  function fondoCelula(visible) {
    if (visible < 0.01) return;
    var m = ampliar(0, 0);
    ctx.save(); ctx.translate(m[0], m[1]); ctx.scale(lupa, lupa);
    pintor.plano(forma, tinta, visible);
    ctx.restore();
    if (tira) suelo(visible, [tira]);
  }
  // Los nombres de las partes, con una línea hasta el sitio que nombran, como en una lámina.
  function nombresCelula(visible) {
    if (visible < 0.01) return;
    if (tira) zonas(visible, [tira]);
    var f = forma, total = function (z) { var x = red.franjas.find(function (o) { return o.nombre === z; }); return x ? x.nodos.length : 0; };
    var poner = function (s, x, y, peso) { ctx.font = peso + " 15px 'Sofia Sans', Arial"; ctx.lineWidth = 4; ctx.strokeStyle = fondo; ctx.strokeText(s, x, y); ctx.fillStyle = css(tinta, 1); ctx.fillText(s, x, y); };
    ctx.save(); ctx.textAlign = "left"; ctx.lineJoin = "round"; ctx.globalAlpha = visible;
    if (lado && lupa > 1.01) { ctx.globalAlpha = visible * 0.88; ctx.fillStyle = fondo; ctx.fillRect(caja[0], caja[1], lado, f.caja[3]); ctx.globalAlpha = visible; }
    var baja = f.caja[3] < 230, libre = caja[1] + 14;        // con poca altura, cada nombre en una sola línea
    [["Fuera de la célula", f.y - f.ry * 0.94], ["Membrana", f.y - f.ry * 0.5], ["Núcleo", f.y], ["Citoplasma", f.y + f.ry * 0.5]].forEach(function (t, i) {
      var n = total(t[0]), y0 = t[1];
      if (!lado) {                          // en el móvil, cada nombre dentro de su parte
        var m = ampliar(f.x, [f.y - f.ry - f.g - 30, f.y - f.ry + f.g + 20, f.y + f.ny - 12, f.y + f.ny + 24][i]);
        ctx.textAlign = "center"; poner(t[0] + " (" + n + ")", m[0], m[1], 600); return;
      }
      var x0 = [f.izquierda(y0, f.rx + f.g, f.ry + f.g) - 4, f.izquierda(y0, f.rx, f.ry), f.x - f.nx * 0.9, f.izquierda(y0, f.rx, f.ry) + f.g + 22][i];
      var lineas = baja ? [(i ? t[0] : "Fuera") + " (" + n + ")"] : (i ? [t[0]] : ["Fuera de la", "célula"]).concat(n + (n === 1 ? " proteína" : " proteínas"));
      var p = ampliar(x0, y0), x = caja[0] + 4, y = Math.max(libre, Math.min(caja[1] + f.caja[3] - 30, p[1] - (i ? 0 : 14)));
      libre = y + lineas.length * 17 + 9;
      if (p[0] > caja[0] + lado && p[0] < caja[0] + caja[2] && p[1] > caja[1] && p[1] < caja[1] + f.caja[3]) {
        ctx.font = "600 15px 'Sofia Sans', Arial";
        var fin = x + ctx.measureText(lineas[0]).width + 8, codo = Math.max(fin, caja[0] + lado - 8);
        [[4, fondo], [1.5, css(tinta, 1)]].forEach(function (l) { ctx.beginPath(); ctx.moveTo(fin, y); ctx.lineTo(codo, y); ctx.lineTo(p[0], p[1]); ctx.lineWidth = l[0]; ctx.strokeStyle = l[1]; ctx.stroke(); });
        ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, 7); ctx.fillStyle = css(tinta, 1); ctx.fill();
      }
      lineas.forEach(function (s, k) { poner(s, x, y + 5 + k * 17, !baja && k === lineas.length - 1 ? 400 : 600); });
    });
    ctx.restore();
  }
  function zonas(visible, lista) {        // su nombre y cuántas proteínas tiene, por encima de las líneas
    if (visible < 0.01) return;
    lista.forEach(function (b) {
      var p = ampliar(caja[0], b.y), q = ampliar(caja[0], b.y + b.h), x = Math.max(caja[0], p[0]) + 12;
      ctx.globalAlpha = visible; ctx.textAlign = "left"; ctx.lineJoin = "round"; ctx.lineWidth = 4; ctx.strokeStyle = fondo; ctx.fillStyle = css(tinta, 1);
      if (lado && lupa > 1.01) {          // al acercar, las proteínas pasan por detrás del nombre
        ctx.globalAlpha = visible * 0.88; ctx.fillStyle = fondo; ctx.fillRect(x - 11, p[1] + 1, lado - 1, q[1] - p[1] - 2); ctx.globalAlpha = visible; ctx.fillStyle = css(tinta, 1);
      }
      var poner = function (t, y, peso) { ctx.font = peso + " 15px 'Sofia Sans', Arial"; ctx.strokeText(t, x, y); ctx.fillText(t, x, y); };
      if (!lado) { poner(b.nombre + " (" + b.n + ")", p[1] + 20, 600); ctx.globalAlpha = 1; return; }
      var lineas = b.nombre === "Fuera de la célula" ? ["Fuera de", "la célula"] : [b.nombre];
      var a = Math.max(p[1], caja[1]), z = Math.min(q[1], caja[1] + caja[3]), alto = z - a, todo = lineas.length + 1;
      if (alto < 18) { ctx.globalAlpha = 1; return; }
      var conCuenta = alto >= todo * 17 + 4, filas = conCuenta ? todo : lineas.length, y = (a + z) / 2 - (filas - 1) * 8.5 + 5;
      if (!conCuenta) lineas = [lineas.join(" ").replace("Fuera de la célula", "Fuera")];
      if (!conCuenta) y = (a + z) / 2 + 5;
      lineas.forEach(function (t, i) { poner(t, y + i * 17, 600); });
      if (conCuenta) poner(b.n + (b.n === 1 ? " proteína" : " proteínas"), y + lineas.length * 17, 400);
      ctx.globalAlpha = 1;
    });
  }
  // Punto hacia el que se arquea una conexión: en el globo, hacia fuera; en el plano, un poco hacia un lado.
  function arco(a, b) {
    var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, s = plano > 0.5 ? 0 : 0.22 * (1 - dos), l = a[0] < b[0] ? 0.1 * dos : -0.1 * dos;
    return [mx + (mx - cam.x) * s + (b[1] - a[1]) * l, my + (my - cam.y) * s - (b[0] - a[0]) * l];
  }

  // --- Dibujo ---
  function cuerpo(visible) {
    if (visible < 0.02) return;
    var r = cam.r, luz = ctx.createRadialGradient(cam.x - r * 0.4, cam.y - r * 0.45, r * 0.05, cam.x, cam.y, r * 1.03);
    luz.addColorStop(0, tinta[0] > 128 ? "rgba(136,212,226," + 0.3 * visible + ")" : "rgba(255,255,255," + 0.3 * visible + ")");
    luz.addColorStop(0.55, "rgba(136,212,226," + 0.16 * visible + ")");
    luz.addColorStop(1, "rgba(6,137,176," + 0.34 * visible + ")");
    ctx.fillStyle = luz;
    ctx.beginPath(); ctx.arc(cam.x, cam.y, r * 1.03, 0, 7); ctx.fill();
    ctx.lineWidth = 1;
    CIRCULOS.forEach(function (c) {
      ctx.beginPath();
      var dentro = false;
      c.forEach(function (p) {
        var q = girar(p);
        if (q[2] < 0) { dentro = false; return; }     // solo la cara de delante
        if (dentro) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]);
        dentro = true;
      });
      ctx.strokeStyle = css(tinta, 0.1 * visible * (1 - cel)); ctx.stroke();
    });
    if (cel > 0.99) return;
    ctx.beginPath(); ctx.arc(cam.x, cam.y, r * 0.31, 0, 7);
    ctx.fillStyle = css(tinta, 0.05 * visible * (1 - cel)); ctx.fill();
    ctx.setLineDash([3, 5]); ctx.strokeStyle = css(tinta, 0.35 * visible * (1 - cel)); ctx.stroke(); ctx.setLineDash([]);
  }
  function fondoDe(z) { return 0.35 + 0.65 * Math.max(0, Math.min(1, (z + 1.1) / 1.9)); }   // lo de atrás, más tenue
  function curva(a, b) {
    // Las conexiones se arquean un poco hacia fuera, siguiendo la esfera.
    var k = arco(a, b);
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(k[0], k[1], b[0], b[1]);
  }
  function radio(d) {
    var globo = enGlobo(d);
    if (dos < 0.001) return globo;
    var enPlano = Math.min((3 + Math.sqrt(d.n.vecinas.length) * 1.05) * d.escala, celda[1] * 0.36, 15) * Math.sqrt(lupa);
    return globo + (enPlano - globo) * dos;
  }
  function enGlobo(d) { return (2.6 + Math.sqrt(d.n.vecinas.length) * 1.25) * Math.max(0.62, Math.min(1.7, cam.r / 270)) * d.escala * d.q[3]; }

  function dibujar() {
    cy = Math.cos(cam.yaw); sy = Math.sin(cam.yaw); cp = Math.cos(cam.pitch); sp = Math.sin(cam.pitch);
    ctx.clearRect(0, 0, w, h);
    var visible = (1 - oculto);
    if (visible < 0.02) return;
    ctx.save();
    if (dos > 0.5 && lupa > 1.01) { ctx.beginPath(); ctx.roundRect(caja[0], caja[1] - 4, caja[2], caja[3] + 8, 14); ctx.clip(); }
    if (dos > 0.01) { suelo(visible * dos * (1 - cel), bandas); fondoCelula(visible * dos * cel); }
    cuerpo(visible * (1 - dos) * (1 - plano) * Math.max(0, Math.min(1, nacer * 1.6 - 0.25)));
    var dentro = visible * (1 - dos) * (1 - plano) * cel;
    if (dentro > 0.01) pintor.atras(cam, girar, fondoDe, tinta, dentro);
    var origen = red.porId.get("TLR2").p;
    nodos.forEach(function (d) {
      // Nacimiento: todas salen de TLR2, cada una un poco después que la anterior.
      var t = d3.easeBackOut.overshoot(1.1)(Math.max(0, Math.min(1, nacer * 1.9 - (d.i % 49) / 54))), p = d.n.p;
      var q = girar(t === 1 ? p : [0, 1, 2].map(function (e) { return origen[e] + (p[e] - origen[e]) * t; }));
      if (plano > 0.001) {
        q[0] += (cam.x + d.plana[0] * cam.r - q[0]) * plano; q[1] += (cam.y + d.plana[1] * cam.r - q[1]) * plano;
        q[2] *= 1 - plano; q[3] += (1 - q[3]) * plano;
      }
      if (dos > 0.001) {
        var s = ampliar(d.s[0], d.s[1]);
        q[0] += (s[0] - q[0]) * dos; q[1] += (s[1] - q[1]) * dos; q[2] += (0.8 - q[2]) * dos; q[3] += (1 - q[3]) * dos;
      }
      q[0] += d.o[0]; q[1] += d.o[1];
      d.q = q; d.r = radio(d);
      if (nacer < 1 && d.n.id === "TLR2") d.r *= brote * (1 + 1.1 * (1 - d3.easeCubicInOut(nacer)));
    });
    separar();
    var lineas = visible * Math.max(0, nacer * 2.5 - 1.5);
    aristas.forEach(function (e) {
      var alfa = e.alfa * lineas * fondoDe((e.a.q[2] + e.b.q[2]) / 2);
      if (alfa < 0.012) return;
      ctx.beginPath(); curva(e.a.q, e.b.q);
      ctx.strokeStyle = css(e.color, alfa); ctx.lineWidth = e.ancho; ctx.stroke();
    });
    if (dentro > 0.01) pintor.borde(cam, tinta, dentro);
    if (extra) proteinaNueva(visible);
    var alto = function (d) { return d.q[2] + (nacer < 1 && d.n.id === "TLR2" ? 9 : 0); };      // al entrar, TLR2 va por delante
    nodos.slice().sort(function (a, b) { return alto(a) - alto(b); }).forEach(function (d) {
      var alfa = d.alfa * visible * (plano > 0.5 ? 1 : fondoDe(d.q[2]));
      if (nacer < 0.02 && d.n.id !== "TLR2") return;
      if (alfa < 0.012) return;
      ctx.beginPath(); ctx.arc(d.q[0], d.q[1], d.r, 0, 7);
      // Primero el color de fondo: tapa las líneas que pasan por detrás.
      ctx.fillStyle = css(d.color, alfa * (1 - d.hueco)); ctx.fill();
      if (d.aro > 0.05) { ctx.lineWidth = 1.5; ctx.strokeStyle = css([255, 255, 255], alfa * d.aro); ctx.stroke(); }
      if (d.hueco > 0.05) { ctx.setLineDash([3, 3]); ctx.lineWidth = 1.5; ctx.strokeStyle = css(d.color, alfa * d.hueco); ctx.stroke(); ctx.setLineDash([]); }
      else if (d.n.localizacion === "sin dato" && opciones.marcarSinDato) { ctx.setLineDash([2, 2]); ctx.lineWidth = 1.2; ctx.strokeStyle = css(tinta, alfa); ctx.stroke(); ctx.setLineDash([]); }
    });
    if (latido && plano < 0.1) latir(visible);
    golpes = golpes.filter(function (o) { return onda(deId.get(o.id), (ahora - o.t) / 900, 120, visible); });
    chispear(visible);
    etiquetas(visible);
    if (plano < 0.1) dibujarRuta(visible);
    ctx.restore();
  }

  var golpes = [];
  function onda(d, t, largo, visible) {
    if (t >= 1) return false;
    ctx.beginPath(); ctx.arc(d.q[0], d.q[1], d.r + d3.easeCubicOut(t) * largo, 0, 7);
    ctx.lineWidth = 3 * (1 - t) + 0.5; ctx.strokeStyle = css(tinta, (1 - t) * 0.8 * visible); ctx.stroke();
    return true;
  }
  var latido = null, maximo = 0, chispas = [], salto = 16;
  function latir(visible) {      // ondas que salen de la proteína de la que se habla
    var d = deId.get(latido);
    if (Web.sinMovimiento()) return;
    [0, 0.5].forEach(function (desfase) {
      var t = (ahora / 2200 + desfase) % 1;
      ctx.beginPath(); ctx.arc(d.q[0], d.q[1], d.r + t * 46, 0, 7);
      ctx.lineWidth = 2; ctx.strokeStyle = css(tinta, (1 - t) * 0.6 * visible); ctx.stroke();
    });
  }
  function chispear(visible) {   // brillos que recorren las conexiones visibles, en cualquiera de los dos sentidos
    if (!maximo || plano > 0.1 || nacer < 1 || Web.sinMovimiento()) { chispas = []; return; }
    if (chispas.length < maximo && Math.random() < 0.25) {
      var e = aristas[Math.floor(Math.random() * aristas.length)];
      for (var i = 0; i < 25 && e.m.alfa < 0.3; i++) e = aristas[Math.floor(Math.random() * aristas.length)];
      if (e.m.alfa > 0.1) chispas.push(Math.random() < 0.5 ? { a: e.a, b: e.b, e: e, t: 0 } : { a: e.b, b: e.a, e: e, t: 0 });
    }
    chispas = chispas.filter(function (c) { c.t += salto / 1300; return c.t < 1 && c.e.m.alfa > 0.1; });
    chispas.forEach(function (c) {
      var a = c.a.q, b = c.b.q, u = c.t, v = 1 - u, m = arco(a, b), kx = m[0], ky = m[1];
      ctx.beginPath(); ctx.arc(v * v * a[0] + 2 * v * u * kx + u * u * b[0], v * v * a[1] + 2 * v * u * ky + u * u * b[1], 2.8, 0, 7);
      ctx.fillStyle = css(tinta, Math.sin(Math.PI * u) * visible); ctx.fill();
    });
  }

  /* --- El camino elegido ---
     Va por encima de todo: línea gruesa con un borde del color del fondo, proteínas numeradas y sus nombres.
     Una sola línea blanca lo recorre del origen al destino, paso a paso, y enciende cada proteína con su color. */
  var rutaAlfa = 0, metaRuta = 0, llegada = "", sitios = {};
  function tamanoRuta(j) {
    var base = w < 600 ? 11.5 : ruta.length > 10 ? 13.5 : 15.5;
    return (j === 0 || j === ruta.length - 1 ? base * 1.25 : base) * Math.sqrt(dos > 0.5 ? 1 : Math.min(1.25, g.zoom));
  }
  // Las que caerían una encima de otra se apartan lo justo para que se lean todas.
  function separar() {
    if (!ruta) return;
    var ds = ruta.map(function (id) { return deId.get(id); }), q = ds.map(function (d) { return [d.q[0], d.q[1]]; }), n = q.length;
    for (var v = 0; v < 14; v++) for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
      var dx = q[j][0] - q[i][0], dy = q[j][1] - q[i][1], l = Math.hypot(dx, dy) || 0.01, falta = tamanoRuta(i) + tamanoRuta(j) + (w < 600 ? 14 : 22) - l;
      if (falta <= 0) continue;
      if (l < 0.5) { dx = 1; dy = 0.3; l = 1.04; }
      var m = falta / l * 0.5;
      q[i][0] -= dx * m; q[i][1] -= dy * m; q[j][0] += dx * m; q[j][1] += dy * m;
    }
    ds.forEach(function (d, i) { d.q[0] += (q[i][0] - d.q[0]) * rutaAlfa; d.q[1] += (q[i][1] - d.q[1]) * rutaAlfa; d.r += (tamanoRuta(i) - d.r) * rutaAlfa; });
  }
  // Puntos de una curva entre dos fracciones de su recorrido.
  function trozo(pts, a, b) {
    var n = pts.length - 1, s = [], en = function (u) { var i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; };
    s.push(en(a));
    for (var i = Math.floor(a * n) + 1; i < b * n; i++) s.push(pts[i]);
    s.push(en(b));
    return s;
  }
  function dibujarRuta(visible) {
    var alfa = rutaAlfa * visible;
    if (!ruta || alfa < 0.02) return;
    var ds = ruta.map(function (id) { return deId.get(id); }), n = ds.length, grueso = w < 600 ? 5 : 6.2, quieto = Web.sinMovimiento();
    var tramos = ds.slice(1).map(function (d, j) {
      var a = ds[j].q, b = d.q, k = arco(a, b), pts = [];
      // En el plano, más arqueadas si las dos están a la misma altura: así saltan por encima de las de en medio.
      var comba = (Math.abs(b[1] - a[1]) < 30 ? 0.26 : 0.1) * dos;
      if (comba > 0.001) k = [k[0] + (b[1] - a[1]) * comba * (a[0] < b[0] ? 1 : -1), k[1] - Math.abs(b[0] - a[0]) * comba];
      for (var i = 0; i <= 24; i++) { var u = i / 24, v = 1 - u; pts.push([v * v * a[0] + 2 * v * u * k[0] + u * u * b[0], v * v * a[1] + 2 * v * u * k[1] + u * u * b[1]]); }
      return pts;
    });

    /* El ritmo. Cada tramo acelera al salir y frena al llegar, y el siguiente arranca antes de que acabe el anterior.
       Al final espera y se recoge igual, desde el origen, más deprisa. */
    var cada = n > 10 ? 430 : 560, dura = cada * 1.5, viaje = (n - 2) * cada + dura, vuelta = viaje + 1900, recoge = cada * 0.5, ciclo = vuelta + (n - 2) * recoge + dura + 450;
    var t = Math.max(0, ahora - inicio - 450) % ciclo, entre = function (x) { return Math.max(0, Math.min(1, x)); };
    var cabeza = function (j) { return quieto ? 1 : d3.easeCubicInOut(entre((t - j * cada) / dura)); };
    var cola = function (j) { return quieto ? 0 : d3.easeCubicInOut(entre((t - vuelta - j * recoge) / dura)); };
    var llega = function (i) { return i ? (i - 1) * cada + dura * 0.8 : 0; };
    var luz = function (i) { return quieto ? 1 : entre((t - llega(i)) / 260) * (1 - entre((t - vuelta - (i ? (i - 1) * recoge + dura * 0.8 : 0)) / 260)); };

    // Se pinta por trozos, de atrás adelante: donde dos tramos se cruzan, el de delante corta al otro entero, con su línea blanca.
    var trozos = [], TR = 6;
    tramos.forEach(function (pts, j) {
      for (var i = 0; i < TR; i++) { var u = (i + 0.5) / TR; trozos.push({ j: j, a: i / TR, b: (i + 1) / TR, z: ds[j].q[2] * (1 - u) + ds[j + 1].q[2] * u + j * 1e-4 }); }
    });
    trozos.sort(function (a, b) { return a.z - b.z; });
    ctx.save();
    ctx.globalAlpha = alfa; ctx.lineJoin = "round";
    var trazar = function (pts, color, ancho, punta) { ctx.lineCap = punta; ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.strokeStyle = color; ctx.lineWidth = ancho; ctx.stroke(); };
    trozos.forEach(function (s) {
      var pts = trozo(tramos[s.j], s.a, s.b), c = cabeza(s.j), a = Math.max(s.a, cola(s.j)), b = Math.min(s.b, c);
      trazar(pts, fondo, grueso + 6.5, "butt"); trazar(trozo(tramos[s.j], Math.max(0, s.a - 0.008), s.b), css(tinta, 1), grueso, "butt");
      if (b <= a) return;
      // El blanco se alarga un pelo por los dos lados: así no se nota la unión entre trozos.
      trazar(trozo(tramos[s.j], Math.max(cola(s.j), a - 0.022), Math.min(c, b + 0.022)), "#fff", grueso * 0.56, "round");
      if (c > s.a && c <= s.b && c < 0.995) {          // la punta, que abre camino
        var p = trozo(tramos[s.j], a, c).pop();
        [[grueso * 0.95 + 2, css(tinta, 1)], [grueso * 0.95, "#fff"]].forEach(function (x) { ctx.beginPath(); ctx.arc(p[0], p[1], x[0], 0, 7); ctx.fillStyle = x[1]; ctx.fill(); });
      }
    });
    var luces = ds.map(function (d, i) { return luz(i); }), dice = luces.map(function (l) { return l > 0.5 ? 1 : 0; }).join("");
    if (g.alAvanzar && dice !== llegada) g.alAvanzar(function (i) { return dice[i] === "1"; });
    llegada = dice;
    ctx.textAlign = "center";
    ds.forEach(function (d, i) {
      // Al llegar, la proteína da un pequeño bote, se enciende con su color y suelta una onda.
      var x = quieto ? 1 : entre((t - llega(i)) / 620), r = d.r * (1 + 0.3 * Math.sin(Math.PI * Math.sqrt(x)) * (1 - x));
      if (x > 0 && x < 1) {
        ctx.beginPath(); ctx.arc(d.q[0], d.q[1], d.r + d3.easeCubicOut(x) * (i === n - 1 ? 34 : 18), 0, 7);
        ctx.lineWidth = 3 * (1 - x) + 0.5; ctx.strokeStyle = css(tinta, (1 - x) * 0.8); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(d.q[0], d.q[1], r + 3, 0, 7); ctx.fillStyle = fondo; ctx.fill();
      ctx.beginPath(); ctx.arc(d.q[0], d.q[1], r, 0, 7); ctx.fillStyle = css(tinta, 1); ctx.fill();
      ctx.globalAlpha = alfa * luces[i]; ctx.beginPath(); ctx.arc(d.q[0], d.q[1], r - 2.5, 0, 7); ctx.fillStyle = Web.COLOR_TIPO[d.n.tipo]; ctx.fill(); ctx.globalAlpha = alfa;
      var px = Math.round(r * 0.98);
      ctx.font = "600 " + px + "px 'Sofia Sans', Arial"; ctx.fillStyle = luces[i] > 0.5 ? "#052b38" : "#fff"; ctx.fillText(i + 1, d.q[0], d.q[1] + px * 0.35);
    });
    nombrarRuta(ds, tramos);
    ctx.restore();
  }
  // Cada nombre busca, alrededor de su proteína, el lado donde no pisa la línea, otra proteína ni otro nombre.
  function nombrarRuta(ds, tramos) {
    var LADOS = [[0, -1], [0, 1], [1, 0], [-1, 0], [0.75, -0.8], [-0.75, -0.8], [0.75, 0.8], [-0.75, 0.8]], puestas = [], px = w < 600 ? 14 : 17, n = ds.length;
    var orden = [0, n - 1].concat(d3.range(1, n - 1));
    orden.forEach(function (j) {
      var d = ds[j], id = d.n.id, punta = j === 0 || j === n - 1;
      ctx.font = "600 " + px + "px 'Sofia Sans', Arial";
      var a = ctx.measureText(id).width + (punta ? 20 : 6), b = px + (punta ? 11 : 5), mejor = null;
      LADOS.forEach(function (v, i) {
        var x = d.q[0] + v[0] * (d.r + 7 + a / 2), y = d.q[1] + v[1] * (d.r + 7 + b / 2), c = [x - a / 2, y - b / 2, x + a / 2, y + b / 2], mal = i * 1.5 - (sitios[id] === i ? 12 : 0);
        if (c[0] < 6 || c[2] > w - 6 || c[1] < 6 || c[3] > h - 6) mal += 400;
        ds.forEach(function (o) { var ex = Math.max(c[0] - o.q[0], 0, o.q[0] - c[2]), ey = Math.max(c[1] - o.q[1], 0, o.q[1] - c[3]); if (o !== d && Math.hypot(ex, ey) < o.r + 3) mal += 120; });
        puestas.forEach(function (o) { if (c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1]) mal += 200; });
        tramos.forEach(function (t) { t.forEach(function (p) { if (p[0] > c[0] - 5 && p[0] < c[2] + 5 && p[1] > c[1] - 5 && p[1] < c[3] + 5) mal += 9; }); });
        if (!mejor || mal < mejor.mal) mejor = { mal: mal, x: x, y: y, c: c, i: i };
      });
      sitios[id] = mejor.i; puestas.push(mejor.c);
      if (punta) {                               // origen y destino, en su etiqueta
        ctx.beginPath(); ctx.roundRect(mejor.c[0], mejor.c[1], a, b, b / 2); ctx.fillStyle = css(tinta, 1); ctx.fill();
        ctx.fillStyle = fondo; ctx.fillText(id, mejor.x, mejor.y + px * 0.34);
      } else {
        ctx.lineWidth = 6; ctx.strokeStyle = fondo; ctx.strokeText(id, mejor.x, mejor.y + px * 0.34);
        ctx.fillStyle = css(tinta, 1); ctx.fillText(id, mejor.x, mejor.y + px * 0.34);
      }
    });
    // En el globo, las partes de la célula se nombran solo donde no pisan el camino.
    if (!cel || dos > 0.05) return;
    ctx.font = "600 14px 'Sofia Sans', Arial"; ctx.lineWidth = 4; ctx.strokeStyle = fondo; ctx.fillStyle = css(tinta, 1);
    [["Membrana", [[0, 1.14], [0, -1.1], [0.95, 0.88], [-0.95, 0.88], [0.95, -0.8], [-0.95, -0.8]]], ["Núcleo", [[0, 0.38], [0, -0.35], [0.3, 0.3], [-0.3, 0.3], [0.32, -0.28], [-0.32, -0.28]]]].forEach(function (t) {
      var a = ctx.measureText(t[0]).width / 2 + 4, v = t[1].find(function (v) {
        var x = cam.x + v[0] * cam.r, y = cam.y + v[1] * cam.r, c = [x - a, y - 14, x + a, y + 6];
        return c[0] > 4 && c[2] < w - 4 && c[1] > 2 && c[3] < h - 2 && !puestas.some(function (o) { return c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1]; }) &&
          !tramos.some(function (s) { return s.some(function (p) { return p[0] > c[0] - 14 && p[0] < c[2] + 14 && p[1] > c[1] - 14 && p[1] < c[3] + 14; }); });
      });
      if (v) { ctx.strokeText(t[0], cam.x + v[0] * cam.r, cam.y + v[1] * cam.r); ctx.fillText(t[0], cam.x + v[0] * cam.r, cam.y + v[1] * cam.r); }
    });
  }
  function proteinaNueva(visible) {
    var il = deId.get(extra).q, x = cam.x - cam.r * 0.62, y = cam.y - cam.r * 1.16, r = 15;
    if (dos > 0.001) { x += (caja[0] + caja[2] - 24 - x) * dos; y += (caja[1] + 18 - y) * dos; }
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(il[0], il[1]);
    ctx.lineWidth = 3; ctx.strokeStyle = css(tinta, visible); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.stroke();
    ctx.font = "600 18px 'Sofia Sans', Arial"; ctx.textAlign = "center"; ctx.fillStyle = css(tinta, visible); ctx.fillText("?", x, y + 6);
  }
  // En el plano caben los nombres de todas, debajo de su punto. Si falta sitio, solo los principales.
  function rotular(visible) {
    var sitio = Math.min(celda[0] / 62, celda[1] / 33) * lupa, todas = sitio >= 1, cajas = [], px = Math.round(Math.min(15, 12.5 * Math.max(1, sitio)));
    ctx.font = "600 " + px + "px 'Sofia Sans', Arial"; ctx.textAlign = "center"; ctx.lineJoin = "round";
    if (ruta) todas = false;                  // con un camino elegido, solo se leen los suyos
    var lista = ruta ? [] : nombres.map(function (id) { return deId.get(id); });
    if (sobre && !(ruta && ruta.includes(sobre.id))) lista.unshift(deId.get(sobre.id));
    if (todas) lista = lista.concat(nodos);
    new Set(lista).forEach(function (d) {
      if (!d || d.alfa < 0.05) return;
      var m = ctx.measureText(d.n.id).width / 2 + 2, x = d.q[0], y = d.q[1] + d.r + px - 1, c = [x - m, y - px + 2, x + m, y + 2];
      if (cajas.some(function (o) { return c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1]; })) return;
      cajas.push(c);
      ctx.globalAlpha = visible * Math.max(0.3, Math.min(1, d.alfa * 1.4));
      ctx.lineWidth = 3; ctx.strokeStyle = fondo; ctx.strokeText(d.n.id, x, y);
      ctx.fillStyle = css(tinta, 1); ctx.fillText(d.n.id, x, y);
      ctx.globalAlpha = 1;
    });
  }
  // En el globo, qué es cada parte de la célula.
  function partes(visible) {
    if (!conPlano || cam.r < 120 || plano > 0.1 || ruta) return;      // con un camino delante quedarían tapados
    ctx.font = "600 13px 'Sofia Sans', Arial"; ctx.textAlign = "center";
    [["Núcleo", cam.y + cam.r * 0.31 - 8], ["Membrana", cam.y + cam.r * 1.03 + 17 - cel * (cam.r * 0.07 + 17)]].forEach(function (t) {
      ctx.lineWidth = 3; ctx.strokeStyle = fondo; ctx.globalAlpha = visible * 0.75; ctx.strokeText(t[0], cam.x, t[1]);
      ctx.fillStyle = css(tinta, 1); ctx.fillText(t[0], cam.x, t[1]); ctx.globalAlpha = 1;
    });
  }
  function etiquetas(visible) {
    if (dos > 0.6) { visible *= (dos - 0.6) / 0.4; rotular(visible); zonas(visible * (1 - cel), bandas); return nombresCelula(visible * cel); }
    partes(visible * Math.max(0, 1 - dos * 4));
    visible *= Math.max(0, 1 - dos * 3);
    if (visible < 0.02) return;
    var cajas = [];
    ctx.font = "600 15px 'Sofia Sans', Arial"; ctx.textAlign = "center"; ctx.lineJoin = "round";
    nombres.forEach(function (id, orden) {
      var d = deId.get(id);
      if (!d || d.alfa < 0.3 || plano > 0.3 || (ruta && ruta.includes(id)) || (nacer < 0.75 && (id !== "TLR2" || brote < 0.8))) return;
      // Al entrar, el nombre de TLR2 acompaña a su tamaño.
      ctx.font = "600 " + (id === "TLR2" && nacer < 1 ? Math.round(14 + 16 * (1 - d3.easeCubicInOut(nacer))) : 15) + "px 'Sofia Sans', Arial";
      if (orden > 3 && d.q[2] < -0.35) return;                    // las de atrás, sin nombre, salvo las principales
      var ancho = ctx.measureText(id).width / 2 + 3, x = d.q[0], y = d.q[1] - d.r - 6;
      var c = [x - ancho, y - 13, x + ancho, y + 4];
      if (cajas.some(function (o) { return c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1]; })) return;
      cajas.push(c);
      ctx.globalAlpha = visible;
      ctx.lineWidth = 4; ctx.strokeStyle = fondo; ctx.strokeText(id, x, y);
      ctx.fillStyle = css(tinta, 1); ctx.fillText(id, x, y);
      ctx.globalAlpha = 1;
    });
  }

  // --- Bucle ---
  function paso(t) {
    var dt = Math.min(120, t - ahora || 16), quieto = Web.sinMovimiento(), k = quieto ? 1 : 1 - Math.exp(-dt / 170);
    ahora = t; salto = dt;
    if (nacer < 1) { 
      if (nacido < 0) nacido = t;
      brote = d3.easeBackOut.overshoot(1.6)(Math.max(0, Math.min(1, (t - nacido - 200) / 700)));
      nacer = Math.min(1, Math.max(0, (t - nacido - 1250) / 2400));
    }
    nodos.forEach(function (d) {
      acercar(d, d.m, k);
      if (d.planaMeta) d.plana = [d.plana[0] + (d.planaMeta[0] - d.plana[0]) * k, d.plana[1] + (d.planaMeta[1] - d.plana[1]) * k];
    });
    aristas.forEach(function (e) { acercar(e, e.m, k); });
    rutaAlfa += (metaRuta - rutaAlfa) * k;
    if (!metaRuta && rutaAlfa < 0.02) ruta = null;
    if (conPlano) {
      dos += (metaDos - dos) * (quieto ? 1 : 1 - Math.exp(-dt / 230));
      if (Math.abs(metaDos - dos) < 0.002) dos = metaDos;
      lupa += (g.zoom - lupa) * k;
      cel += (metaCel - cel) * (quieto ? 1 : 1 - Math.exp(-dt / 230));
      if (Math.abs(metaCel - cel) < 0.004) cel = metaCel;
      if (dos) nodos.forEach(function (d) { d.s = [d.s[0] + (d.sm[0] - d.s[0]) * k, d.s[1] + (d.sm[1] - d.s[1]) * k]; });
    }
    muelles(dt, quieto);
    plano += (metaPlano - plano) * k; oculto += (metaOculto - oculto) * k;
    for (var e = 0; e < 3; e++) tinta[e] += (metaTinta[e] - tinta[e]) * k;
    var kc = quieto || !cam.r ? 1 : 1 - Math.exp(-dt / (opciones.rapido ? 60 : 200));
    cam.x += (meta.x - cam.x) * kc; cam.y += (meta.y - cam.y) * kc; cam.r += (meta.r * g.zoom - cam.r) * kc;
    if (alFinal) {
      // Entrada: TLR2 de frente en el centro de la pantalla; la cámara se aleja y el globo se va a su sitio.
      var p = red.porId.get("TLR2").p, u = d3.easeCubicInOut(nacer), lejos = 1 - u;
      var frente = Math.atan2(-p[0], p[2]), giro = Math.atan2(Math.sin(alFinal.yaw - frente), Math.cos(alFinal.yaw - frente));
      var alza = Math.atan2(p[1], Math.hypot(p[0], p[2]));
      cam.yaw = frente + giro * u; cam.pitch = alza + (alFinal.pitch - alza) * u;
      cam.x = w / 2 + (meta.x - w / 2) * u; cam.y = h / 2 + (meta.y - h / 2) * u; cam.r = meta.r * Math.pow(2.8, lejos);
      vuelo = 0;
      if (nacer === 1) alFinal = null;
    }
    else if (arrastre) { /* manda la mano */ }
    else if (objetivo) {
      var dy = Math.atan2(Math.sin(objetivo[0] - cam.yaw), Math.cos(objetivo[0] - cam.yaw)), kg = quieto ? 1 : 1 - Math.exp(-dt / 260);
      cam.yaw += dy * kg; cam.pitch += (objetivo[1] - cam.pitch) * kg;
    } else {
      if (!quieto && !sobre) cam.yaw += dt * 0.00011;
      cam.yaw += vuelo; cam.pitch += (-0.25 - cam.pitch) * 0.01;
      vuelo *= 0.94;
    }
    dibujar();
  }
  // --- Mover una proteína: se deja llevar un poco, sus vecinas la acompañan y, al soltarla, vuelve a su sitio ---
  var cogida = null;
  function muelles(dt, quieto) {
    var tiran = new Map();
    if (cogida) {
      var l = Math.hypot(cogida.x, cogida.y), tope = Math.max(70, Math.min(130, cam.r * 0.42)), f = l ? tope * Math.tanh(l / tope) / l : 0;
      cogida.d.n.vecinas.forEach(function (v) { var m = f * 0.22 * v.arista.score; tiran.set(v.id, [cogida.x * m, cogida.y * m]); });
      tiran.set(cogida.d.n.id, [cogida.x * f, cogida.y * f]);
    }
    nodos.forEach(function (d) {
      var m = tiran.get(d.n.id) || [0, 0], suya = cogida && cogida.d === d;
      for (var e = 0; e < 2; e++) {
        if (quieto) { d.o[e] = m[e]; d.v[e] = 0; continue; }
        if (!m[e] && Math.abs(d.o[e]) < 0.05 && Math.abs(d.v[e]) < 1) { d.o[e] = d.v[e] = 0; continue; }
        // En pasos cortos, para que el muelle no se dispare si el navegador va lento.
        for (var i = 0, s = Math.min(dt, 64) / 4000; i < 4; i++) {
          d.v[e] += ((m[e] - d.o[e]) * (suya ? 900 : 170) - d.v[e] * (suya ? 55 : 13)) * s;
          d.o[e] += d.v[e] * s;
        }
      }
    });
  }
  function medir() {
    var c = lienzo.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    w = lienzo.clientWidth; h = lienzo.clientHeight;
    if (!c.width) return;
    lienzo.width = w * dpr; lienzo.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // --- Ratón y dedo: girar, pasar por encima y pulsar ---
  var arrastre = null, sobre = null;
  function cercana(e) {
    if (plano > 0.3) return null;                // dibujando una forma, los puntos no son proteínas
    var c = lienzo.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top, mejor = null, dist = 1e9;
    nodos.forEach(function (d) {
      if (d.alfa < 0.15) return;
      var l = Math.hypot(d.q[0] - x, d.q[1] - y) - d.r, limite = e.pointerType === "touch" ? 20 : 9;
      if (l < limite && l - d.q[2] * 8 < dist) { mejor = d; dist = l - d.q[2] * 8; }
    });
    return mejor ? mejor.n : null;
  }
  lienzo.addEventListener("pointerdown", function (e) { if (e.button) return; var n = conPlano && plano < 0.1 ? cercana(e) : null; cogida = n ? { d: deId.get(n.id), x: 0, y: 0 } : null; arrastre = { x: e.clientX, y: e.clientY, total: 0 }; lienzo.setPointerCapture(e.pointerId); lienzo.style.cursor = !cogida && metaDos && g.zoom === 1 ? "default" : "grabbing"; });
  lienzo.addEventListener("pointermove", function (e) {
    if (arrastre) {
      var dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
      arrastre.total += Math.abs(dx) + Math.abs(dy); arrastre.x = e.clientX; arrastre.y = e.clientY;
      if (cogida) { if (arrastre.total > 5) { cogida.x += dx; cogida.y += dy; Web.apunte(null); } return; }
      if (metaDos) { mover(dx, dy); return; }
      if (arrastre.total > 5) {
        objetivo = null; vuelo = dx / cam.r; cam.yaw += vuelo;
        cam.pitch = Math.max(-1.3, Math.min(1.3, cam.pitch - dy / cam.r));
      }
      return;
    }
    var n = cercana(e);
    lienzo.style.cursor = n ? "pointer" : metaDos && g.zoom === 1 ? "default" : "grab";
    if (apunte) { if (n) Web.apunte(e, n.id, apunte(n)); else if (sobre) Web.apunte(null); }
    if (n !== sobre) { sobre = n; if (g.alPasar) g.alPasar(n); }
  });
  lienzo.addEventListener("pointerup", function (e) { var a = arrastre; arrastre = cogida = null; lienzo.style.cursor = sobre ? "pointer" : "grab"; if (a && a.total <= 5 && g.alPulsar) g.alPulsar(cercana(e)); });
  lienzo.addEventListener("pointercancel", function () { arrastre = cogida = null; });
  lienzo.addEventListener("pointerleave", function () { if (sobre && !arrastre) { sobre = null; Web.apunte(null); if (g.alPasar) g.alPasar(null); } });

  // Con el teclado: flechas a los lados para girar, + y − para acercar.
  if (!lienzo.hasAttribute("aria-hidden")) lienzo.tabIndex = 0;
  lienzo.addEventListener("keydown", function (e) {
    var lado = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    if (metaDos && lado) { if (g.zoom > 1) { e.preventDefault(); mover(lado[0], lado[1]); } return; }
    var giro = { ArrowLeft: -0.045, ArrowRight: 0.045 }[e.key], acerca = { "+": 1.2, "-": 1 / 1.2 }[e.key];
    if (giro) { e.preventDefault(); objetivo = null; if (Web.sinMovimiento()) cam.yaw += giro * 4; else vuelo = giro; }
    if (acerca) g.acercar(acerca);
  });

  // La rueda solo acerca con Ctrl, para no bloquear el deslizamiento de la página.
  if (conPlano) lienzo.addEventListener("wheel", function (e) { if (e.ctrlKey) { e.preventDefault(); g.acercar(Math.exp(-e.deltaY * 0.003)); } }, { passive: false });

  // --- Botones: vista 3D o 2D, acercar y alejar, con una línea que dice qué se puede hacer ---
  var control = null;
  function boton(texto, nombre, alPulsar) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = texto; b.setAttribute("aria-label", nombre); b.title = nombre;
    b.addEventListener("click", alPulsar);
    return b;
  }
  if (conPlano) {
    control = document.createElement("div"); control.className = "vista";
    var pista = document.createElement("p"), par = document.createElement("div");
    par.className = "par"; par.setAttribute("role", "group"); par.setAttribute("aria-label", "Cómo ver la red");
    var b3 = boton("3D", "Ver la red como un globo", function () { Web.cambiarVista("3D"); }), b2 = boton("2D", "Ver la red en plano", function () { Web.cambiarVista("2D"); });
    par.append(b3, b2);
    // Interruptor de la célula de fondo, el mismo en todos los apartados.
    var llave = document.createElement("label"), casilla = document.createElement("input");
    llave.className = "llave"; casilla.type = "checkbox"; casilla.setAttribute("role", "switch"); casilla.checked = Web.celula;
    llave.append(casilla, document.createElement("i"), "Célula"); llave.title = "Ver la célula de fondo, con sus partes";
    casilla.addEventListener("change", function () { Web.cambiarCelula(casilla.checked); });
    addEventListener("celula", function () { metaCel = Web.celula ? 1 : 0; casilla.checked = Web.celula; colocarPlano(); });
    if (lienzo.id !== "lienzo-red") leyenda();      // en «La red» los colores ya están explicados
    control.append(pista, llave, par, boton("+", "Acercar", function () { g.acercar(1.35); }), boton("−", "Alejar", function () { g.acercar(1 / 1.35); }));
    lienzo.after(control);
    addEventListener("vista", function () { ponerVista(false); });
    // Si cambia el tamaño del dibujo, se vuelve a medir para que no se deforme.
    new ResizeObserver(function () {
      if (!marcha || (lienzo.clientWidth === w && lienzo.clientHeight === h)) return;
      medir(); if (puesto) g.colocar.apply(g, puesto); else colocarPlano();
    }).observe(lienzo);
  }
  function leyenda() {
    var caja = document.createElement("div"), lista = document.createElement("ul");
    var abrir = function (si) { lista.hidden = !si; b.setAttribute("aria-expanded", si); }, b = boton("Qué significa cada color", "Qué significa cada color", function () { abrir(lista.hidden); });
    caja.className = "clave-color"; b.removeAttribute("title"); abrir(false);
    Object.keys(Web.COLOR_TIPO).filter(function (t) { return red.nodos.some(function (n) { return n.tipo === t; }); }).forEach(function (t) {
      var li = document.createElement("li"), i = document.createElement("i");
      i.style.setProperty("--c", Web.COLOR_TIPO[t]); li.append(i, t === "Otra" ? "otro tipo" : Web.minuscula(t)); lista.append(li);
    });
    caja.append(b, lista); control.append(caja);
    document.addEventListener("pointerdown", function (e) { if (!caja.contains(e.target)) abrir(false); });
    caja.addEventListener("keydown", function (e) { if (e.key === "Escape" && !lista.hidden) { e.stopPropagation(); abrir(false); b.focus(); } });
  }
  function ponerVista(deGolpe) {
    if (!conPlano) return;
    metaDos = Web.vista === "2D" ? 1 : 0;
    escena.classList.toggle("en-plano", Boolean(metaDos));
    b3.setAttribute("aria-pressed", !metaDos); b2.setAttribute("aria-pressed", Boolean(metaDos));
    pista.textContent = (metaDos ? "Arrastra una proteína para moverla" : "Arrastra el fondo para girar o una proteína para moverla") + ". Púlsala para " + (opciones.pulsar || "abrir su ficha") + ".";
    g.zoom = 1; mueve = [0, 0]; tocar();
    colocarPlano();                          // el texto de la pista cambia de alto: se vuelve a medir el hueco
    if (deGolpe) { dos = metaDos; cel = metaCel = Web.celula ? 1 : 0; casilla.checked = Web.celula; colocarPlano(); }
  }
  function tocar() { lienzo.style.touchAction = metaDos && g.zoom > 1 ? "none" : ""; }
  g.acercar = function (f) { g.zoom = Math.max(1, Math.min(2.8, g.zoom * f)); if (g.zoom < 1.02) g.zoom = 1; if (metaDos) mover(0, 0); tocar(); };

  // --- Lo que usan las piezas ---
  g.golpe = function (id) { if (!Web.sinMovimiento()) golpes.push({ id: id, t: ahora }); };   // una onda al quitar o devolver
  g.estilo = function (nodo, arista) {     // cada función devuelve {color, alfa, escala, hueco, aro} o {color, alfa, ancho}
    nodos.forEach(function (d) { var s = nodo(d.n); d.m = { color: rgb(s.color), alfa: s.alfa === undefined ? 1 : s.alfa, escala: s.escala || 1, hueco: s.hueco || 0, aro: s.aro || 0 }; });
    aristas.forEach(function (e) { var s = arista(e.dato); e.m = { color: rgb(s.color), alfa: s.alfa, ancho: s.ancho || 1 }; });
  };
  g.nombrar = function (ids) { nombres = ids; };
  g.tono = function (colorFondo, colorTinta) { fondo = colorFondo; metaTinta = rgb(colorTinta); };
  g.encuadrar = function (x, y, r) { meta = { x: x, y: y, r: r }; puesto = null; colocarPlano(); };
  g.mirar = function (ids) {               // gira hasta dejar delante una proteína o un grupo; null: vuelve a girar sola
    if (!ids) { objetivo = null; return; }
    var p = [0, 1, 2].map(function (e) { return d3.mean([].concat(ids), function (id) { return red.porId.get(id).p[e]; }); });
    var l = Math.hypot(p[0], p[1], p[2]) || 1;
    objetivo = [Math.atan2(-p[0], p[2]) + 0.35, Math.asin(p[1] / l) * 0.75];
  };
  g.empujar = function (d) { if (!objetivo) vuelo = Math.max(-0.06, Math.min(0.06, vuelo + d)); };
  g.recorrer = function (ids) {             // un camino entero, en orden; null: ninguno
    metaRuta = ids ? 1 : 0;
    if (!ids) return;
    ruta = ids.slice(); rutaAlfa = 0; inicio = ahora; llegada = ""; sitios = {};
  };
  // Busca el giro en el que el camino se ve mejor: proteínas separadas, pocos cruces y el destino a la derecha del origen.
  // Devuelve lo que ocupa con radio 1, para encuadrarlo.
  g.enfocar = function (ids) {
    var ps = ids.map(function (id) { return red.porId.get(id).p; }), n = ps.length, mejor = null;
    var lado = function (a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); };
    for (var i = 0; i < 72; i++) for (var pitch = -0.6; pitch < 0.65; pitch += 0.2) {
      var yaw = i / 72 * 2 * Math.PI, a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), s = Math.sin(pitch), mal = Math.abs(pitch + 0.2) * 0.15;
      var q = ps.map(function (p) { var x = p[0] * a + p[2] * b, z = -p[0] * b + p[2] * a, y = p[1] * c - z * s; z = p[1] * s + z * c; var f = 4 / (4 - z); return [x * f, y * f, z]; });
      for (var j = 0; j < n; j++) {
        mal -= q[j][2] * 0.12 / n;
        for (var k = j + 1; k < n; k++) mal += 5 * Math.pow(Math.max(0, 0.36 - Math.hypot(q[j][0] - q[k][0], q[j][1] - q[k][1])), 2) / 0.13;
        for (k = 0; k < n - 1; k++) {
          if (k > j && k > j + 1 && j < n - 1 && lado(q[j], q[j + 1], q[k]) * lado(q[j], q[j + 1], q[k + 1]) < 0 && lado(q[k], q[k + 1], q[j]) * lado(q[k], q[k + 1], q[j + 1]) < 0) mal += 0.5;
          if (k === j || k + 1 === j) continue;
          // Lo cerca que pasa la línea, ya arqueada, de una proteína que no es suya: parecería que se para en ella.
          var cerca = 9;
          for (var e = 1; e < 10; e++) {
            var u = e / 10, v = 1 - u, m = 2 * v * u * 0.61;
            cerca = Math.min(cerca, Math.hypot(q[j][0] - (v * v + m) * q[k][0] - (u * u + m) * q[k + 1][0], q[j][1] - (v * v + m) * q[k][1] - (u * u + m) * q[k + 1][1]));
          }
          mal += 4 * Math.pow(Math.max(0, 0.17 - cerca), 2) / 0.0289;
        }
      }
      mal -= Math.max(-0.8, Math.min(0.8, q[n - 1][0] - q[0][0])) * 0.6;
      if (!mejor || mal < mejor.mal) mejor = { mal: mal, yaw: yaw, pitch: pitch, puntos: q, x: d3.extent(q, function (v) { return v[0]; }), y: d3.extent(q, function (v) { return v[1]; }) };
    }
    objetivo = [mejor.yaw, mejor.pitch];
    return mejor;
  };
  g.latir = function (id) { latido = id; };                // null: sin ondas
  g.chispas = function (n) { maximo = n; };
  // Sitio habitual en los apartados: a la derecha del titular; en el móvil, centrado.
  g.colocar = function (x, y, r) {
    if (innerWidth < 768) g.encuadrar(w / 2, h * 0.5, Math.min(w * 0.37, h * 0.36));
    else g.encuadrar(w * (x || 0.62), h * (y || 0.46), Math.min(h * (r || 0.365), w * 0.23));
    puesto = [x, y, r];
  };
  g.anadir = function (id) { extra = id; };
  g.aplanar = function (lugar) {           // lugar(i, total) da la posición plana; null: vuelve a ser un globo
    metaPlano = lugar ? 1 : 0;
    if (lugar) nodos.forEach(function (d) { d.planaMeta = lugar(d.i, nodos.length); if (plano < 0.05) d.plana = d.planaMeta; });
  };
  g.ocultar = function (si) { metaOculto = si ? 1 : 0; };
  g.nacer = function () { if (!Web.sinMovimiento()) { nacer = 0; nacido = -1; brote = 0; alFinal = { yaw: 0.4, pitch: -0.25 }; } };
  g.medir = medir;
  g.tamano = function () { return [w, h]; };
  g.arrancar = function () {
    ponerVista(true);
    medir();
    if (Web.camara) Object.assign(cam, Web.camara);
    if (!marcha) marcha = d3.timer(function () { paso(performance.now()); });
  };
  g.parar = function () { if (marcha) marcha.stop(); marcha = null; Web.camara = Object.assign({}, cam); };
  return g;
};

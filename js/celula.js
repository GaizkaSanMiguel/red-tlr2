/* La célula de fondo, en plano y en globo. Solo pinta contexto: va siempre por detrás de las conexiones.
   Para que no estorbe se usa una vista «fantasma»: primero la pared de atrás, luego los orgánulos ordenados por
   profundidad y muy transparentes y, de la parte de delante, solo el borde. El centro queda despejado. */
Web.celula = true;
try { if (localStorage.getItem("celula") === "no") Web.celula = false; } catch (e) { /* sin memoria */ }
Web.cambiarCelula = function (si) {
  Web.celula = si;
  try { localStorage.setItem("celula", si ? "si" : "no"); } catch (e) { /* sin memoria */ }
  Web.medir("select_content", { content_type: "celula", content_id: si ? "con célula" : "sin célula" });
  dispatchEvent(new Event("celula"));
};

Web.pintorCelula = function (ctx) {
  var TAU = 2 * Math.PI, EXP = 2.5;
  var c = {}, claro = true, aire, trazo, hondo;      // colores según el fondo
  function color(v, a) { return "rgba(" + v[0] + "," + v[1] + "," + v[2] + "," + a.toFixed(3) + ")"; }
  function tonos(tinta) {
    claro = tinta[0] > 128;
    aire = claro ? [136, 212, 226] : [255, 255, 255]; trazo = claro ? [160, 222, 234] : [0, 100, 142]; hondo = claro ? [136, 212, 226] : [0, 120, 168];
  }
  // Puntos repartidos por igual sobre una esfera.
  function esfera(n, r) { return d3.range(n).map(function (i) { var y = 1 - 2 * (i + 0.5) / n, k = Math.sqrt(1 - y * y), t = i * 2.39996; return [Math.cos(t) * k * r, y * r, Math.sin(t) * k * r]; }); }
  function linea(p) { ctx.beginPath(); p.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); }

  // --- Orgánulos: los mismos trazos sirven para el plano y para el globo ---
  function mitocondria(a, b, r, v) {
    var x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, nx = -y / l, ny = x / l, n = Math.max(2, Math.round(l / r * 2.2)), p = [], g = Math.atan2(y, x);
    ctx.lineCap = ctx.lineJoin = "round";
    linea([a, b]); ctx.lineWidth = r * 2; ctx.strokeStyle = color(aire, (claro ? 0.2 : 0.42) * v); ctx.stroke();
    ctx.beginPath();
    ctx.arc(b[0], b[1], r, g - Math.PI / 2, g + Math.PI / 2); ctx.arc(a[0], a[1], r, g + Math.PI / 2, g + Math.PI * 1.5); ctx.closePath();
    ctx.lineWidth = Math.max(1, r * 0.1); ctx.strokeStyle = color(trazo, 0.62 * v); ctx.stroke();
    for (var i = 0; i <= n; i++) { var u = i / n, s = (i % 2 ? 1 : -1) * r * 0.58; p.push([a[0] + x * u + nx * s, a[1] + y * u + ny * s]); }
    linea(p); ctx.lineWidth = Math.max(1, r * 0.13); ctx.strokeStyle = color(trazo, 0.45 * v); ctx.stroke();
  }
  function cinta(p, ancho, v) {         // retículo endoplasmático y aparato de Golgi
    ctx.lineCap = ctx.lineJoin = "round"; linea(p);
    ctx.lineWidth = ancho; ctx.strokeStyle = color(trazo, 0.34 * v); ctx.stroke();
    ctx.lineWidth = Math.max(0.5, ancho - 2.2); ctx.strokeStyle = color(aire, (claro ? 0.13 : 0.4) * v); ctx.stroke();
  }
  function bola(x, y, r, v) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = color(aire, (claro ? 0.15 : 0.4) * v); ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = color(trazo, 0.5 * v); ctx.stroke();
  }
  function granos(p, r, v) { ctx.beginPath(); p.forEach(function (q) { ctx.moveTo(q[0] + r, q[1]); ctx.arc(q[0], q[1], r, 0, TAU); }); ctx.fillStyle = color(trazo, v); ctx.fill(); }

  /* --- En plano ---
     La célula es un óvalo. forma(caja) devuelve su geometría y dónde cae cada sitio. */
  function anillo(x, y, rx, ry) {        // recorre el óvalo a paso constante; 0 es la izquierda
    var p = [], l = [0];
    for (var i = 0; i <= 360; i++) {
      var t = Math.PI + i / 360 * TAU, a = Math.cos(t), b = Math.sin(t);
      p.push([x + rx * Math.sign(a) * Math.pow(Math.abs(a), 2 / EXP), y + ry * Math.sign(b) * Math.pow(Math.abs(b), 2 / EXP)]);
      if (i) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    }
    var f = function (u) {
      var m = (((u % 1) + 1) % 1) * l[360], k = Math.min(360, Math.max(1, d3.bisectLeft(l, m))), s = (m - l[k - 1]) / (l[k] - l[k - 1] || 1);
      return [p[k - 1][0] + (p[k][0] - p[k - 1][0]) * s, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * s];
    };
    f.puntos = p; f.largo = l[360];
    return f;
  }
  c.forma = function (x, y, w, h) {
    var m = Math.min(w, h), fuera = Math.max(34, Math.min(56, m * 0.125)), g = Math.max(9, Math.min(16, m * 0.036));
    var f = { x: x + w / 2, y: y + h / 2, rx: Math.max(40, w / 2 - fuera - g), ry: Math.max(40, h / 2 - fuera - g), g: g, caja: [x, y, w, h] };
    f.nx = f.rx * (w > h ? 0.34 : 0.46); f.ny = f.ry * (w > h ? 0.42 : 0.28);
    f.borde = anillo(f.x, f.y, f.rx, f.ry); f.dentro = anillo(f.x, f.y, f.rx - g, f.ry - g); f.afuera = anillo(f.x, f.y, f.rx + g, f.ry + g);
    var lejos = anillo(f.x, f.y, f.rx + g + fuera * 0.5, f.ry + g + fuera * 0.45), cerca = [0.62, 0.8].map(function (s) { return anillo(f.x, f.y, f.rx * s, f.ry * s); });
    var mitades = [anillo(f.x, f.y, f.rx - g * 0.5, f.ry - g * 0.5), anillo(f.x, f.y, f.rx + g * 0.5, f.ry + g * 0.5)];
    f.sitio = function (zona, i, n) {
      if (zona === "exterior") return lejos((i + 0.5) / n);
      if (zona === "membrana") return mitades[i % 2]((i + 0.5) / n);
      if (zona === "citoplasma") return cerca[i % 2]((i + 0.5) / n);
      if (!i) return [f.x, f.y];
      var t = Math.PI + (i - 1) / (n - 1) * TAU; return [f.x + Math.cos(t) * f.nx * 0.66, f.y + Math.sin(t) * f.ny * 0.64];
    };
    f.izquierda = function (y, rx, ry) { return f.x - rx * Math.pow(Math.max(0, 1 - Math.pow(Math.abs((y - f.y) / ry), EXP)), 1 / EXP); };
    var n = Math.round(f.borde.largo / Math.max(6.5, g * 0.62));
    f.lipidos = d3.range(n).map(function (i) { return f.afuera(i / n).concat(f.dentro(i / n)); });
    // Ribosomas sueltos, siempre en el mismo sitio.
    var azar = d3.randomLcg(0.42);
    f.polvo = d3.range(70).map(function () { var s = Math.sqrt(0.2 + azar() * 0.55), t = azar() * TAU; return [f.x + Math.cos(t) * f.rx * s, f.y + Math.sin(t) * f.ry * s]; });
    return f;
  };
  c.plano = function (f, tinta, v) {
    if (v < 0.01) return;
    tonos(tinta);
    var ancha = f.rx > f.ry, e = Math.min(f.rx, f.ry * 1.5), mov = function (x, y) { return [f.x + x * f.rx, f.y + y * f.ry]; };
    ctx.save();
    linea(f.borde.puntos); ctx.closePath(); ctx.fillStyle = color(aire, (claro ? 0.085 : 0.3) * v); ctx.fill();
    // Membrana: dos capas de lípidos, con las cabezas hacia fuera y hacia dentro.
    var cabezas = [];
    ctx.beginPath();
    f.lipidos.forEach(function (l) {
      var x = l[2] - l[0], y = l[3] - l[1];
      ctx.moveTo(l[0], l[1]); ctx.lineTo(l[0] + x * 0.44, l[1] + y * 0.44); ctx.moveTo(l[2], l[3]); ctx.lineTo(l[2] - x * 0.44, l[3] - y * 0.44);
      cabezas.push([l[0], l[1]], [l[2], l[3]]);
    });
    ctx.lineWidth = 1.2; ctx.strokeStyle = color(trazo, 0.4 * v); ctx.stroke();
    granos(cabezas, Math.max(2.1, f.g * 0.2), 0.72 * v);
    granos(f.polvo, 1.3, 0.4 * v);
    // Retículo: cintas alrededor del núcleo.
    [[1.2, 2.0, 4.1], [1.38, 2.2, 3.95], [1.56, 2.45, 3.75], [1.2, -0.95, 0.75], [1.38, -0.75, 0.5]].forEach(function (a) {
      cinta(d3.range(41).map(function (i) { var t = a[1] + (a[2] - a[1]) * i / 40, s = a[0] + 0.035 * Math.sin(i * 0.95); return [f.x + Math.cos(t) * f.nx * s, f.y + Math.sin(t) * f.ny * s]; }), e * 0.032, v);
    });
    // Golgi: pila de cintas curvas.
    var go = ancha ? mov(0.6, 0.05) : mov(0.1, 0.5);
    d3.range(4).forEach(function (k) {
      cinta(d3.range(13).map(function (i) { var s = i / 6 - 1, l = e * (0.16 - Math.abs(k - 1.5) * 0.018); return [go[0] + (k - 1.5) * e * 0.052 + s * s * e * 0.045, go[1] + s * l]; }), e * 0.034, v);
    });
    (ancha ? [[0.5, -0.52, 0.5], [-0.56, 0.5, -0.35], [0.36, 0.64, 0.12], [-0.5, -0.54, 0.25]] : [[0.4, -0.55, 0.7], [-0.4, 0.55, -0.5], [0.42, 0.24, 1.2], [-0.42, -0.4, 0.3]]).forEach(function (m) {
      var p = mov(m[0], m[1]), x = Math.cos(m[2]) * e * 0.1, y = Math.sin(m[2]) * e * 0.1;
      mitocondria([p[0] - x, p[1] - y], [p[0] + x, p[1] + y], e * 0.062, v);
    });
    [[0.74, -0.2, 1], [0.7, 0.36, 0.7], [0.1, -0.7, 0.9], [-0.15, 0.72, 1], [-0.72, 0.12, 0.8], [-0.7, -0.18, 0.55], [0.18, 0.7, 0.5]].forEach(function (b) { var p = mov(b[0], b[1]); bola(p[0], p[1], e * 0.03 * b[2], v); });
    // Núcleo: doble envoltura con poros, nucléolo y cromatina.
    ctx.beginPath(); ctx.ellipse(f.x, f.y, f.nx, f.ny, 0, 0, TAU); ctx.fillStyle = color(hondo, (claro ? 0.17 : 0.2) * v); ctx.fill();
    ctx.setLineDash([e * 0.1, e * 0.028]); ctx.lineCap = "butt";
    [0, e * 0.02].forEach(function (s, i) { ctx.beginPath(); ctx.ellipse(f.x, f.y, f.nx - s, f.ny - s, 0, 0, TAU); ctx.lineWidth = i ? 1.4 : 2.2; ctx.strokeStyle = color(trazo, 0.7 * v); ctx.stroke(); });
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(f.x + f.nx * 0.3, f.y - f.ny * 0.2, Math.min(f.nx, f.ny) * 0.27, 0, TAU); ctx.fillStyle = color(hondo, (claro ? 0.2 : 0.24) * v); ctx.fill();
    [[-0.5, -0.3], [-0.35, 0.42], [0.45, 0.4]].forEach(function (m, k) {
      linea(d3.range(28).map(function (i) { var u = i / 27 - 0.5; return [f.x + (m[0] + u * 0.5) * f.nx, f.y + (m[1] + 0.13 * Math.sin(i * 0.9 + k * 2) + 0.06 * Math.cos(i * 1.7)) * f.ny]; }));
      ctx.lineWidth = 1.6; ctx.strokeStyle = color(trazo, 0.36 * v); ctx.stroke();
    });
    ctx.restore();
  };

  /* --- En globo --- */
  var LIPIDOS = esfera(620, 1), POROS = esfera(54, 0.31), piezas = [];
  var unidad = function (v) { var l = Math.hypot(v[0], v[1], v[2]); return v.map(function (x) { return x / l; }); };
  var cruz = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  var suma = function (a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }, CERO = [0, 0, 0];
  // Cada orgánulo: su dirección desde el centro y el eje en el que se alarga.
  [[0.9, -0.5, 0.35], [-0.75, 0.45, 0.6], [0.2, 0.75, -0.75], [-0.6, -0.55, -0.7], [0.75, 0.5, 0.5]].forEach(function (d, i) {
    var u = unidad(d), eje = unidad(cruz(u, i % 2 ? [0.3, 1, 0.2] : [1, 0.2, 0.4])), m = suma(CERO, u, 0.66);
    piezas.push({ tipo: "mito", c: m, a: suma(m, eje, -0.085), b: suma(m, eje, 0.085) });
  });
  var lejosGolgi = unidad([-0.95, -0.12, 0.45]), ejeGolgi = unidad(cruz(lejosGolgi, [0.1, 0.2, 1]));
  d3.range(4).forEach(function (k) {
    piezas.push({ tipo: "cinta", ancho: 0.036, p: d3.range(11).map(function (i) { var s = i / 5 - 1; return suma(suma(CERO, lejosGolgi, 0.56 + k * 0.052 - s * s * 0.045), ejeGolgi, s * (0.15 - Math.abs(k - 1.5) * 0.018)); }) });
  });
  [[0.39, 0, 1.9, 0.2], [0.44, 0.15, 1.7, 0.25], [0.39, 2.6, 4.4, -0.35], [0.44, 2.8, 4.2, -0.3], [0.41, 4.7, 6, 0.5]].forEach(function (r) {
    piezas.push({ tipo: "cinta", ancho: 0.034, p: d3.range(25).map(function (i) { var t = r[1] + (r[2] - r[1]) * i / 24, f = r[3] + 0.09 * Math.sin(i * 0.8); return [Math.cos(t) * Math.cos(f) * r[0], Math.sin(f) * r[0], Math.sin(t) * Math.cos(f) * r[0]]; }) });
  });
  esfera(11, 1).forEach(function (u, i) { piezas.push({ tipo: "bola", c: suma(CERO, u, 0.58 + (i * 0.37 % 1) * 0.28), r: 0.02 + (i * 0.618 % 1) * 0.022 }); });
  piezas.push({ tipo: "nucleo", c: CERO });

  // girar(p) devuelve [x, y, profundidad, aumento]; tenue(z) apaga lo que queda lejos.
  c.atras = function (cam, girar, tenue, tinta, v) {
    tonos(tinta);
    var r = cam.r, lejos = [], medio = [];
    ctx.save();
    // Pared de atrás: las cabezas de los lípidos, que giran con la célula.
    LIPIDOS.forEach(function (p) { var q = girar(p); if (q[2] < -0.45) lejos.push(q); else if (q[2] < 0.1) medio.push(q); });
    granos(lejos, Math.max(1, r * 0.0055), 0.2 * v); granos(medio, Math.max(1, r * 0.006), 0.3 * v);
    piezas.map(function (o) {
      var q = o.p ? o.p.map(girar) : girar(o.c);
      return { o: o, q: q, z: o.p ? d3.mean(q, function (s) { return s[2]; }) : q[2] };
    }).sort(function (a, b) { return a.z - b.z; }).forEach(function (s) {
      var o = s.o, q = s.q, a = v * (0.5 + 0.5 * tenue(s.z));
      if (o.tipo === "mito") mitocondria(girar(o.a), girar(o.b), 0.056 * r * q[3], a);
      else if (o.tipo === "cinta") cinta(q, o.ancho * r, a);
      else if (o.tipo === "bola") bola(q[0], q[1], o.r * r * q[3], a);
      else nucleo(cam, girar, v);
    });
    ctx.restore();
  };
  function nucleo(cam, girar, v) {
    var r = cam.r * 0.31, l = ctx.createRadialGradient(cam.x - r * 0.35, cam.y - r * 0.4, r * 0.1, cam.x, cam.y, r);
    l.addColorStop(0, color(aire, (claro ? 0.2 : 0.4) * v)); l.addColorStop(1, color(hondo, (claro ? 0.22 : 0.3) * v));
    ctx.beginPath(); ctx.arc(cam.x, cam.y, r, 0, TAU); ctx.fillStyle = l; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = color(trazo, 0.6 * v); ctx.stroke();
    ctx.beginPath(); ctx.arc(cam.x, cam.y, r * 0.93, 0, TAU); ctx.lineWidth = 1; ctx.strokeStyle = color(trazo, 0.4 * v); ctx.stroke();
    var n = girar([0.09, -0.06, 0.07]); ctx.beginPath(); ctx.arc(n[0], n[1], r * 0.3, 0, TAU); ctx.fillStyle = color(hondo, (claro ? 0.2 : 0.26) * v); ctx.fill();
    POROS.forEach(function (p) {          // los poros de delante, casi invisibles salvo en el borde
      var q = girar(p), z = q[2] / 0.31, a = z < 0 ? 0.28 : 0.1 + 0.5 * Math.pow(Math.max(0, 1 - z), 2);
      ctx.beginPath(); ctx.arc(q[0], q[1], cam.r * 0.0095, 0, TAU); ctx.lineWidth = 1; ctx.strokeStyle = color(trazo, a * v); ctx.stroke();
    });
  }
  // La membrana vista de canto, como si la célula estuviera cortada: solo el contorno, sin tapar el interior.
  c.borde = function (cam, tinta, v) {
    tonos(tinta);
    var a = cam.r * 1.012, b = cam.r * 1.072, m = (b - a) * 0.44, n = Math.round(TAU * b / Math.max(6.5, cam.r * 0.027)), cabezas = [];
    ctx.save(); ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var t = i / n * TAU, x = Math.cos(t), y = Math.sin(t);
      cabezas.push([cam.x + x * a, cam.y + y * a], [cam.x + x * b, cam.y + y * b]);
      ctx.moveTo(cam.x + x * a, cam.y + y * a); ctx.lineTo(cam.x + x * (a + m), cam.y + y * (a + m));
      ctx.moveTo(cam.x + x * b, cam.y + y * b); ctx.lineTo(cam.x + x * (b - m), cam.y + y * (b - m));
    }
    ctx.lineWidth = 1.1; ctx.strokeStyle = color(trazo, 0.36 * v); ctx.stroke();
    granos(cabezas, Math.max(1.5, cam.r * 0.0085), 0.62 * v);
    ctx.restore();
  };
  return c;
};

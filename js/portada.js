/* Página principal: un solo globo acompaña todo el recorrido y cambia en cada parada. */
Web.portada = function (datos) {
  var red = datos.red, $ = Web.$;
  var camino = datos.rutas.rutas[0].pasos;
  var P = Web.PALETA, g = Web.globo($("globo-inicio"), red, { rapido: true, apunte: null });
  var frase = $("frase"), TITULO = frase.textContent, presentado = false, actual = -1, reloj = null, perdida = false;


  var toca = function (a, id) { return a.source === id || a.target === id; };

  // Cada parada: colores de la página, sitio del globo (fracciones de la pantalla) y aspecto de la red.
  var PARADAS = [
    { fondo: P.blanco, tinta: P.tinta, x: 0.66, y: 0.52, r: 0.36, nombres: ["TLR2"],
      nodo: function (n) { return n.id === "TLR2" ? { color: P.azul, escala: 1.9 } : { color: n.localizacion === "exterior" ? P.cielo : P.medio }; },
      arista: function () { return { color: P.azul, alfa: 0.2 }; } },
    { fondo: P.noche, tinta: P.blanco, x: 0.68, y: 0.52, r: 0.4, nombres: ["TLR2", "NFKB1", "IL10", "TRAF6", "MYD88", "TNF", "EGFR", "TLR4"],
      nodo: function (n) { return { color: Web.COLOR_TIPO[n.tipo], escala: n.id === "TLR2" ? 1.7 : 1.1 }; },
      arista: function (a) { return toca(a, "TLR2") ? { color: P.cielo, alfa: 0.75, ancho: 1.4 } : { color: P.cielo, alfa: 0.1 }; } },
    { fondo: P.cielo, tinta: P.tinta, x: 0.31, y: 0.48, r: 0.36, nombres: camino, ruta: camino, mirar: camino,
      nodo: function (n) { return { color: Web.COLOR_TIPO[n.tipo], alfa: 0.85, escala: 0.85, aro: 0.9 }; },
      arista: function () { return { color: P.blanco, alfa: 0.1 }; } },
    { fondo: P.azul, tinta: P.blanco, x: 0.73, y: 0.5, r: 0.52, nombres: ["NFKB1", "TLR2"], mirar: "NFKB1", alterna: true,
      nodo: function (n) { return n.id === "NFKB1" ? { color: P.blanco, escala: 2.3, hueco: perdida ? 1 : 0 } : { color: Web.COLOR_TIPO[n.tipo], alfa: 0.95, aro: 0.5 }; },
      arista: function (a) { return toca(a, "NFKB1") ? { color: P.blanco, alfa: perdida ? 0 : 1.2, ancho: 2 } : { color: P.cielo, alfa: 0.12 }; } },
    { fondo: P.noche, tinta: P.blanco, x: 0.31, y: 0.5, r: 0.42, nombres: ["TLR2"],
      nodo: function (n) { return { color: n.vecinas.some(function (v) { return v.arista.fuentes.length > 1; }) ? P.blanco : P.medio, escala: 0.8 }; },
      arista: function (a) { return a.fuentes.length > 1 ? { color: P.cielo, alfa: 1, ancho: 1.8 } : { color: P.medio, alfa: 0.07 }; } },
    { fondo: P.medio, tinta: P.tinta, x: 0.7, y: 0.56, r: 0.36, nombres: ["IL10"], mirar: "IL10", nueva: "IL10",
      nodo: function (n) { return n.id === "IL10" ? { color: P.tinta, alfa: 3, escala: 2 } : { color: Web.COLOR_TIPO[n.tipo], alfa: 0.8, aro: 0.8 }; },
      arista: function () { return { color: P.blanco, alfa: 0.12 }; } },
    { fondo: P.claro, tinta: P.tinta, x: 0.31, y: 0.5, r: 0.36, nombres: [], plano: ventana,
      nodo: function () { return { color: P.azul, escala: 0.9 }; }, arista: function () { return { color: P.azul, alfa: 0 }; } },
    { fondo: P.noche, tinta: P.blanco, x: 0.7, y: 0.5, r: 0.36, nombres: ["TLR2"] }
  ];
  PARADAS[7].nodo = PARADAS[1].nodo; PARADAS[7].arista = PARADAS[1].arista;

  // Las proteínas se ordenan formando una ventana de navegador.
  function ventana(i) {
    var marco = 56, barra = 16, a = 1.15, b = 0.78;
    if (i < marco) {
      var t = i / marco * (4 * a + 4 * b);
      if (t < 2 * a) return [-a + t, -b];
      if ((t -= 2 * a) < 2 * b) return [a, -b + t];
      if ((t -= 2 * b) < 2 * a) return [a - t, b];
      return [-a, b - (t - 2 * a)];
    }
    if ((i -= marco) < barra) return [-a + (i + 0.5) * 2 * a / barra, -b + 0.27];
    i -= barra;
    return [-a + 0.3 + (i % 9) * 0.21, -0.16 + Math.floor(i / 9) * 0.28];
  }

  Web.ventana = ventana;

  function aspecto(sobre) {
    var p = PARADAS[actual];
    if (!p) return;
    if (p.plano) sobre = null;
    var cerca = sobre ? new Set([sobre.id].concat(sobre.vecinas.map(function (v) { return v.id; }))) : null;
    g.estilo(function (n) {
      var s = p.nodo(n);
      return cerca && !cerca.has(n.id) ? Object.assign({}, s, { alfa: 0.2 }) : s;
    }, function (a) {
      return cerca ? { color: p.tinta, alfa: toca(a, sobre.id) ? 0.9 : 0.03, ancho: 1.6 } : p.arista(a);
    });
    g.nombrar(sobre ? [sobre.id] : p.nombres);
  }

  function parar() { clearInterval(reloj); reloj = null; perdida = false; }
  function llegar(i) {
    if (i === actual) return;
    actual = i;
    parar();
    var p = PARADAS[i];
    if (enMapa) document.documentElement.style.setProperty("--tinta", p.tinta); else situar(i);
    g.tono(p.fondo, p.tinta);
    g.latir(p.alterna ? "NFKB1" : p.nueva || (i < 2 ? "TLR2" : null)); g.chispas(i === 1 || i === 4 ? 26 : 10);
    g.mirar(p.mirar || null); g.recorrer(p.ruta || null); if (p.ruta) g.enfocar(p.ruta); g.anadir(p.nueva || null); g.aplanar(p.plano || null);
    if (p.alterna && !Web.sinMovimiento()) reloj = setInterval(function () { perdida = !perdida; aspecto(null); }, 1900);
    aspecto(null);
  }

  // Las paradas solo marcan cuánto se ha bajado: el texto está fijo y el color nuevo se abre desde el globo al ritmo del deslizamiento.
  var secciones = Array.from(document.querySelectorAll(".parada")), inicio = $("inicio"), bloques = secciones.map(function (s) { return s.querySelector(".bloque"); });
  secciones.forEach(function (s, i) {
    s.style.setProperty("--tinta", PARADAS[i].tinta);
  });
  function pestana(s) { return document.querySelector("#pestanas a[href='#/" + s.id.replace(/^p-/, "") + "']"); }
  function nombreDe(s) { var p = pestana(s); return p ? p.textContent : ""; }
  // Mientras se recorre la portada, la pestaña de arriba señala por qué apartado vas.
  function situar(i) {
    var suya = pestana(secciones[i]) || document.querySelector("#pestanas a");
    $("pestanas").classList.add("recorriendo");
    document.querySelectorAll("#pestanas a").forEach(function (a) { a.classList.toggle("aqui", a === suya); });
    $("donde").textContent = nombreDe(secciones[i]);
  }
  function crearOla() { var o = document.createElement("div"); o.className = "ola"; inicio.prepend(o); return o; }
  var ola = crearOla(), borde = crearOla();       // «borde» queda debajo y abre paso con un tono intermedio
  function tramo() { return secciones[1].offsetTop || innerHeight; }
  function tope(x) { return Math.max(0, Math.min(PARADAS.length - 1, x)); }

  // Dibuja el paso de la parada i a la parada k; t va de 0 (toda i) a 1 (toda k).
  function pintar(i, k, t) {
    if (Web.sinMovimiento()) t = Math.round(t);
    var a = PARADAS[i], b = PARADAS[k], e = d3.easeSinInOut(t), w = innerWidth, h = innerHeight, movil = w < 768;
    var mezcla = function (c) { return a[c] + (b[c] - a[c]) * e; };
    var x = w * (movil ? 0.5 : mezcla("x")), y = h * (movil ? 0.36 : mezcla("y"));
    g.encuadrar(x, y, movil ? Math.min(w * 0.37, h * 0.25) * (0.75 + mezcla("r") * 0.65) : Math.min(h, w * 0.62) * mezcla("r"));
    // El color nuevo se abre en círculo desde el centro del globo.
    var lejos = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 4, en = "px at " + x.toFixed(1) + "px " + y.toFixed(1) + "px)";
    var medio = [P.cielo, P.medio, P.azul].find(function (c) { return c !== a.fondo && c !== b.fondo; });
    inicio.style.backgroundColor = t === 1 ? b.fondo : a.fondo;
    ola.hidden = borde.hidden = t === 0 || t === 1;
    ola.style.backgroundColor = b.fondo; borde.style.backgroundColor = medio;
    ola.style.clipPath = "circle(" + (lejos * e).toFixed(1) + en;
    borde.style.clipPath = "circle(" + (lejos * (e + 0.09 * Math.sin(Math.PI * t))).toFixed(1) + en;
    // El texto acompaña: el que se va se aparta y el que llega entra por el otro lado.
    var lado = k >= i ? 1 : -1;
    secciones.forEach(function (s, j) {
      var ve = j === i && i !== k ? 1 - t / 0.42 : j === k ? (i === k ? 1 : (t - 0.55) / 0.4) : 0, va = j === i && i !== k ? -t : j === k && i !== k ? 1 - t : 0;
      ve = Math.max(0, Math.min(1, ve));
      Array.from(s.children).forEach(function (c) { c.style.opacity = ve; c.style.visibility = ve < 0.02 ? "hidden" : "visible"; });
      bloques[j].style.transform = ve && va ? "translateY(" + (va * lado * h * 0.42).toFixed(1) + "px)" : "";
    });
    var cerca = t < 0.5 ? i : k;
    document.documentElement.style.setProperty("--tinta", PARADAS[cerca].tinta);
    if (cerca) document.body.classList.add("ya-desliza");      // ya sabe cómo va: el color siguiente deja de asomarse
    llegar(cerca);
  }

  // --- El deslizamiento sigue a la mano y, al parar o soltar, se coloca solo en un apartado ---
  // donde: posición en apartados (2,4 = a medio camino entre el 2 y el 3). Un muelle la lleva hacia «rumbo» sin tirones.
  var donde = 0, rumbo = 0, prisa = 0, base = 0, cuadro = null, reposo = null, fuerte = 12, salto = null, marca = 0;
  function mostrarDonde() { var i = Math.min(PARADAS.length - 2, Math.floor(donde)); pintar(i, i + 1, donde - i); }
  function mover() { if (cuadro === null) { marca = performance.now(); cuadro = requestAnimationFrame(seguir); } }
  function seguir(ya) {
    var dt = Math.max(0.001, Math.min(0.1, (ya - marca) / 1000)), antes = donde;
    marca = ya; cuadro = null;
    // Muelle con amortiguación crítica: arranca y frena suave, y no rebota.
    var falta = donde - rumbo, freno = Math.exp(-fuerte * dt), c = prisa + fuerte * falta;
    donde = rumbo + (falta + c * dt) * freno;
    prisa = (prisa - fuerte * c * dt) * freno;
    var fin = Math.abs(donde - rumbo) < 0.0012 && Math.abs(prisa) < 0.02;
    if (fin) { donde = rumbo; prisa = 0; }
    if (salto) pintar(salto.de, salto.a, Math.min(1, Math.max(0, (donde - salto.desde) / (salto.a - salto.desde))));
    else { mostrarDonde(); scrollTo({ top: donde * tramo(), behavior: "instant" }); }
    g.empujar((donde - antes) * 0.06);
    if (fin) { if (Number.isInteger(donde)) base = donde; salto = null; } else mover();
  }
  function parado() { if (cuadro !== null) cancelAnimationFrame(cuadro); cuadro = null; clearTimeout(reposo); salto = null; prisa = 0; }
  // Con moverse un poco (18 %) en una dirección basta para pasar; con menos, vuelve a donde estaba.
  function colocar() {
    clearTimeout(reposo);
    if (enMapa || inicio.hidden) return;
    var d = rumbo - base;
    fuerte = 8.5;
    rumbo = tope(Math.abs(d) <= 1 ? (Math.abs(d) >= 0.18 ? base + Math.sign(d) : base) : Math.round(rumbo));
    mover();
  }
  function ir(i) {
    i = tope(i);
    clearTimeout(reposo);
    if (Web.sinMovimiento()) { parado(); donde = rumbo = base = i; mostrarDonde(); scrollTo({ top: i * tramo(), behavior: "instant" }); return; }
    var lejos = Math.abs(i - donde) > 1.5;
    if (salto) { parado(); donde = rumbo = base = actual; lejos = Math.abs(i - donde) > 1.5; }
    if (lejos) {                               // de un salto, sin pasar por los colores de en medio
      salto = { de: Math.round(donde), a: i, desde: i - Math.sign(i - donde) };
      donde = salto.desde; prisa = 0;
      scrollTo({ top: i * tramo(), behavior: "instant" });
    }
    rumbo = i; fuerte = 8.5; mover();
  }
  function deslizar() {
    if (enMapa) { encuadrarMapa(); return; }
    if (cuadro !== null || salto || Math.abs(scrollY - donde * tramo()) < 2) return;      // lo hemos movido nosotros
    // Otra cosa ha movido la página: la cuenta de la línea lateral o un enlace.
    donde = rumbo = tope(scrollY / tramo()); prisa = 0;
    mostrarDonde();
    clearTimeout(reposo);
    reposo = setTimeout(soltar, 160);
  }
  function soltar() {
    if ($("hilo").classList.contains("arrastrando")) { reposo = setTimeout(soltar, 80); return; }      // aún la tiene cogida
    base = rumbo = Math.round(donde); colocar();      // al más cercano
  }

  function vale(e) { return !enMapa && !inicio.hidden && !e.ctrlKey && !document.querySelector("dialog[open]"); }
  var previa = 0, fuerza = 0, cola = false;
  addEventListener("wheel", function (e) {
    if (!vale(e) || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    e.preventDefault();
    var t = e.timeStamp, d = e.deltaY * (e.deltaMode ? 33 : 1), f = Math.abs(d);
    if (t - previa > 140 || f > fuerza * 1.6) cola = false;
    var resto = cola && f < fuerza;            // el panel táctil sigue mandando un rato, cada vez con menos fuerza
    previa = t; fuerza = f;
    if (resto || salto) return;
    if (Math.abs(donde - Math.round(rumbo)) < 0.04 && Math.abs(rumbo - base) >= 1) base = Math.round(rumbo);      // ya ha llegado: puede seguir al siguiente
    if (cuadro === null) base = Math.round(donde);
    var nuevo = rumbo + Math.max(-0.3, Math.min(0.3, d / 100 * 0.22));
    rumbo = tope(Math.max(base - 1, Math.min(base + 1, nuevo)));       // cada gesto llega, como mucho, al apartado de al lado
    if (Math.abs(rumbo - base) >= 1) cola = true;
    fuerte = 12; mover();
    clearTimeout(reposo); reposo = setTimeout(colocar, 170);
  }, { passive: false });
  var dedo = null;
  inicio.addEventListener("touchstart", function (e) {
    dedo = null;
    if (e.touches.length !== 1 || !vale(e) || salto) return;
    clearTimeout(reposo);
    dedo = { x: e.touches[0].clientX, y: e.touches[0].clientY, en: donde, sigue: false };
    base = Math.round(donde);
  }, { passive: true });
  inicio.addEventListener("touchmove", function (e) {
    if (!dedo) return;
    var dx = e.touches[0].clientX - dedo.x, dy = dedo.y - e.touches[0].clientY;
    if (!dedo.sigue) { if (Math.abs(dy) < 8) return; if (Math.abs(dx) > Math.abs(dy)) { dedo = null; return; } dedo.sigue = true; }
    rumbo = tope(Math.max(base - 1, Math.min(base + 1, dedo.en + dy / (innerHeight * 0.6))));
    fuerte = 26; mover();                      // pegado al dedo
  }, { passive: true });
  ["touchend", "touchcancel"].forEach(function (t) { inicio.addEventListener(t, function () { if (dedo || donde !== Math.round(donde)) { dedo = null; colocar(); } }); });
  addEventListener("keydown", function (e) {
    if (!vale(e) || e.altKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === " " && /^(A|BUTTON)$/.test(e.target.tagName)) return;
    var n = Math.round(rumbo), a = { ArrowDown: n + 1, PageDown: n + 1, " ": n + (e.shiftKey ? -1 : 1), ArrowUp: n - 1, PageUp: n - 1, Home: 0, End: PARADAS.length - 1 }[e.key];
    if (a === undefined) return;
    e.preventDefault(); ir(a);
  });
  inicio.addEventListener("click", function (e) {
    var a = e.target.closest("a[href^='#p-']"), i = a ? secciones.findIndex(function (s) { return "#" + s.id === a.getAttribute("href"); }) : -1;
    if (i >= 0) { e.preventDefault(); ir(i); }
  });

  // --- Vista global: el globo se aleja y los apartados aparecen alrededor ---
  var enMapa = false, mapa = $("mapa"), opciones = Array.from(mapa.querySelectorAll("[data-parada]"));
  function encuadrarMapa() {
    var w = innerWidth, h = innerHeight, movil = w < 768;
    var x = w / 2, y = h * (movil ? 0.4 : 0.5), r = movil ? Math.min(w * 0.3, h * 0.145) : Math.min(h * 0.27, w * 0.17);
    g.encuadrar(x, y, r);
    // Una línea une cada opción con el globo, como en la red.
    d3.select(mapa).select("svg").attr("viewBox", [0, 0, w, h]).selectAll("line").data(movil ? [] : opciones).join("line").each(function (o) {
      var c = o.getBoundingClientRect(), izquierda = c.left < x, px = izquierda ? c.right + 10 : c.left - 10, py = c.top + c.height / 2;
      var d = Math.hypot(px - x, py - y);
      d3.select(this).attr("x1", px).attr("y1", py).attr("x2", x + (px - x) / d * r * 1.06).attr("y2", y + (py - y) / d * r * 1.06);
    });
  }
  function verEnMapa(i) {
    llegar(i);
    $("inicio").style.backgroundColor = PARADAS[i].fondo;
    d3.select(mapa).selectAll("line").classed("activa", function (o) { return +o.dataset.parada === i && mapa.matches(":hover, :focus-within"); });
  }
  opciones.forEach(function (o) {
    ["mouseenter", "focus"].forEach(function (e) { o.addEventListener(e, function () { verEnMapa(+o.dataset.parada); }); });
  });

  function escribir(texto) {
    if (frase.dataset.texto === texto) return;
    frase.dataset.texto = texto;
    frase.textContent = "";
    Array.from(texto).forEach(function (c, i) {
      var s = document.createElement("span");
      s.textContent = c; s.style.setProperty("--i", i);
      frase.append(s);
    });
  }
  g.alPasar = function (n) {
    aspecto(n);
    escribir(n ? n.id + ", " + n.vecinas.length + (n.vecinas.length === 1 ? " conexión" : " conexiones") : TITULO);
  };
  g.alPulsar = function (n) { if (n) location.hash = "#/red/" + n.id; };

  // Deja la portada quieta y entera en la parada i.
  function asentar(i) {
    parado(); donde = rumbo = base = i;
    scrollTo({ top: i * tramo(), behavior: "instant" }); mostrarDonde();
  }

  return {
    abrir: function (conMapa) {
      enMapa = conMapa; actual = -1;
      g.arrancar();
      if (!presentado && !conMapa && scrollY < 10) { g.nacer(); document.body.classList.add("entrando"); }
      presentado = true;
      escribir(TITULO);
      addEventListener("scroll", deslizar, { passive: true });
      if (enMapa) { $("pestanas").classList.remove("recorriendo"); verEnMapa(1); encuadrarMapa(); } else asentar(tope(Math.round(scrollY / tramo())));
    },
    deslizar: deslizar, ir: ir, colores: PARADAS,
    dibujar: function () { g.medir(); if (enMapa) encuadrarMapa(); else asentar(Math.max(0, actual)); },
    cerrar: function () {
      parar(); g.parar(); escribir(TITULO); parado();
      ola.hidden = borde.hidden = true; removeEventListener("scroll", deslizar);
      document.documentElement.style.removeProperty("--tinta");
      $("pestanas").classList.remove("recorriendo");
      document.body.classList.remove("entrando");
    }
  };
};

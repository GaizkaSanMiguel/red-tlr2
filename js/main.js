/* Carga los datos y decide qué se ve: el recorrido (#/), la vista global (#/mapa) o un apartado (#/nombre). */
(async function () {
  var $ = Web.$, aviso = $("aviso"), raiz = document.documentElement;
  function avisar(t) { $("cargando").remove(); aviso.textContent = t; aviso.hidden = false; }
  if (!window.d3) return avisar("No se ha podido cargar D3. Comprueba la conexión a internet y recarga la página.");

  // Con doble clic (file:) el navegador no deja leer los JSON: se usa su copia, data/datos.js.
  function copia() {
    return new Promise(function (bien, mal) {
      var s = document.createElement("script");
      s.src = "data/datos.js"; s.onload = function () { bien(window.DATOS); }; s.onerror = function () { mal(new Error("falta data/datos.js")); };
      document.head.append(s);
    });
  }

  var datos = {};
  try {
    if (location.protocol === "file:") datos = await copia();
    else await Promise.all(["red", "solapamiento", "preguntas", "rutas"].map(async function (nombre) {
      var r = await fetch("data/" + nombre + ".json");
      if (!r.ok) throw new Error(nombre + ".json: " + r.status);
      datos[nombre] = await r.json();
    }));
    // Las letras cambian el ancho de los textos: se espera a que lleguen antes de dibujar.
    await Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 1500); })]);
    Web.preparar(datos.red);
  } catch (e) {
    console.error(e);
    return avisar("No se han podido cargar los datos. Recarga la página; si sigue igual, comprueba que existe la carpeta data.");
  }

  // --- Cifras y respuestas: siempre salen de los datos ---
  var red = datos.red, unidas = Web.alcanzables(red, new Set()).size, grado = function (id) { return red.porId.get(id).vecinas.length; };
  var cifras = {
    proteinas: red.nodos.length, conexiones: red.aristas.length, tlr2: grado("TLR2"), il10: grado("IL10"), nfkb1: grado("NFKB1"),
    pasos: datos.rutas.rutas[0].pasos.length - 1, corto: datos.rutas.rutas[1].pasos.length - 1,
    quedan: Web.alcanzables(red, new Set(["NFKB1"])).size - 1, sueltas: unidas - 1 - Web.alcanzables(red, new Set(["NFKB1"])).size,
    altas: red.aristas.filter(function (a) { return a.score >= 0.7; }).length,
    acuerdos: red.aristas.filter(function (a) { return a.fuentes.length > 1; }).length,
    unafuente: red.aristas.filter(function (a) { return a.fuentes.length < 2; }).length,
    solocliente: red.aristas.filter(function (a) { return !a.fuentes.length; }).length
  };
  document.querySelectorAll("[data-cifra]").forEach(function (e) { e.textContent = Web.numero(cifras[e.dataset.cifra]); });
  document.querySelectorAll("[data-pregunta]").forEach(function (hueco) {
    var p = datos.preguntas.preguntas.find(function (x) { return x.id === hueco.dataset.pregunta; }), caja = d3.select(hueco);
    caja.append("h2").text(p.pregunta);
    // Borde continuo: lo comprobado en el grafo. Borde discontinuo: la hipótesis, como las conexiones sin respaldo.
    var r = caja.append("div").attr("class", "respuesta");
    [["Lo que muestra el grafo", p.grafo], ["Hipótesis y límites", p.hipotesis]].forEach(function (b) {
      var c = r.append("div");
      c.append("h3").text(b[0]);
      c.append("p").text(b[1]);
    });
  });

  document.querySelectorAll("[data-lectura]").forEach(function (f) { Web.explicar(f, f.dataset.lectura, datos); });

  var inicio = Web.portada(datos), piezas = {};
  Object.keys(Web.piezas).forEach(function (id) { piezas[id] = Web.piezas[id](datos); });
  var activa, bajado = 0, alPrincipio = false, ancho = innerWidth, altura = innerHeight, titulo = document.title;
  var enInicio = function (id) { return id === null || id === "mapa"; };

  // --- Gráficos y franjas: se animan al aparecer, cada vez que se abre el apartado ---
  var dibujados = new Set();
  var vigia = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) {
      var el = e.target;
      if (!e.isIntersecting) {
        if (!el.getClientRects().length) { dibujados.delete(el); el.classList.remove("visto"); }
        return;
      }
      if (el.dataset.grafico && el.clientWidth && !dibujados.has(el)) { dibujados.add(el); Web.graficos[el.dataset.grafico](el, datos, true); }
      el.classList.add("visto");
    });
  }, { rootMargin: "0px 0px -18% 0px" });
  document.querySelectorAll("[data-grafico], .franja").forEach(function (el) { vigia.observe(el); });

  // Las cifras del titular cuentan desde cero.
  function contar(caja) {
    if (Web.sinMovimiento()) return;
    d3.select(caja).selectAll(".cifras [data-cifra]").each(function () {
      var fin = cifras[this.dataset.cifra], el = this;
      d3.select(el).transition().duration(1400).delay(250).ease(d3.easeCubicOut).tween("cuenta", function () { return function (t) { el.textContent = Web.numero(Math.round(fin * t)); }; });
    });
  }

  function leerRuta() {
    var m = location.hash.match(/^#\/([\w-]+)(?:\/([\w-]+))?$/);
    return m && (m[1] === "mapa" || $("v-" + m[1])) ? { id: m[1], dato: m[2] } : { id: null };
  }

  function mostrar(ruta) {
    var antes = activa;
    if (antes === null) bajado = scrollY;
    if (antes !== undefined) { if (enInicio(antes)) inicio.cerrar(); else piezas[antes].cerrar(); }
    activa = ruta.id;
    document.body.classList.toggle("en-apartado", !enInicio(activa));
    document.body.classList.toggle("en-mapa", activa === "mapa");
    document.querySelectorAll("#menu a, #pestanas a").forEach(function (a) {
      if (a.hash === (activa ? "#/" + activa : "#/")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    $("inicio").hidden = !enInicio(activa);
    $("mapa").hidden = activa !== "mapa";
    document.querySelectorAll(".abierta").forEach(function (v) { v.hidden = v.id !== "v-" + activa; });
    // El icono del globo va a la vista global y, desde ella, al recorrido.
    $("donde").textContent = enInicio(activa) ? "" : $("v-" + activa).querySelector(".cabecera span").textContent;
    $("cerrar").hidden = activa === null;
    $("ir-mapa").href = activa === "mapa" ? "#/" : "#/mapa";
    if (activa === "mapa") $("ir-mapa").setAttribute("aria-current", "page"); else $("ir-mapa").removeAttribute("aria-current");
    if (enInicio(activa)) {
      Web.sigue(null);
      document.title = activa ? "Vista global | " + titulo : titulo;
      scrollTo({ top: activa || !antes || alPrincipio ? 0 : bajado, behavior: "instant" });
      alPrincipio = false;
      inicio.abrir(activa === "mapa");
      Web.hilo.poner(activa ? [] : Array.from(document.querySelectorAll(".parada")), null, inicio.colores, inicio.ir);
      var ancla = !activa && location.hash.length > 2 && document.querySelector(location.hash.replace(/[^#\w-]/g, ""));
      if (ancla) ancla.scrollIntoView();
      var enlace = antes && document.querySelector((activa ? "#mapa" : "main") + " [href='#/" + antes + "']");
      if (enlace) enlace.focus({ preventScroll: true });
    } else {
      var v = $("v-" + activa), h = v.querySelector("h1");
      document.title = h.textContent + " | " + titulo;
      scrollTo({ top: 0, behavior: "instant" });
      piezas[activa].abrir(ruta.dato);
      Web.hilo.poner(Array.from(v.querySelectorAll(".escena, .franja, .siguiente")), v);
      Web.sigue(v);
      contar(v);
      h.focus({ preventScroll: true });
      var pregunta = /^P\d$/.test(ruta.dato || "") && v.querySelector("[data-pregunta='" + ruta.dato + "']");
      if (pregunta) pregunta.closest(".franja").scrollIntoView({ behavior: "instant" });
      if (ruta.dato === "leer" && activa === "red") $("leer-grafo").scrollIntoView({ behavior: "instant" });
    }
  }

  // Cada apartado cuenta como una página vista.
  function anotar() { Web.medir("page_view", { page_title: document.title, page_location: location.href }); }

  // Cada globo empieza donde estaba el anterior, así que basta con un fundido.
  function navegar() {
    var ruta = leerRuta();
    document.querySelectorAll("dialog[open]").forEach(function (d) { d.close(); });
    if (ruta.id === null && activa === null) return;       // enlaces internos del recorrido
    var seguido = enInicio(ruta.id) && enInicio(activa);   // mismo globo: se mueve solo
    if (!document.startViewTransition || Web.sinMovimiento() || seguido) { mostrar(ruta); return anotar(); }
    // Al cambiar muy deprisa, el fundido anterior se cancela: no es un error.
    // La página nueva sube y tapa la anterior; al volver, baja desde arriba.
    var orden = [null, "mapa"].concat(Object.keys(Web.piezas).sort(function (a, b) { return $("v-" + a).compareDocumentPosition($("v-" + b)) & 4 ? -1 : 1; }));
    raiz.classList.toggle("atras", orden.indexOf(ruta.id) < orden.indexOf(activa));
    document.startViewTransition(function () { mostrar(ruta); anotar(); }).ready.catch(function () {});
  }

  // El logo lleva siempre al principio del todo.
  document.querySelectorAll(".logo").forEach(function (l) {
    l.addEventListener("click", function (e) {
      if (activa === null) { e.preventDefault(); inicio.ir(0); } else alPrincipio = true;
    });
  });

  // --- Menú y ayuda ---
  $("abrir-menu").addEventListener("click", function () { $("menu").showModal(); });
  $("abrir-ayuda").addEventListener("click", function () { $("menu").close(); $("ayuda").showModal(); Web.medir("select_content", { content_type: "ayuda", content_id: "ayuda" }); });
  document.querySelectorAll("dialog").forEach(function (d) {
    d.querySelector(".cerrar-dialogo").addEventListener("click", function () { d.close(); });
    d.addEventListener("click", function (e) { if (e.target.closest("a")) d.close(); });
  });

  $("cargando").remove();
  mostrar(leerRuta());
  anotar();
  addEventListener("hashchange", navegar);
  addEventListener("keydown", function (e) {
    if (e.key === "Escape" && activa !== null && !document.querySelector("dialog[open]") && document.activeElement.tagName !== "INPUT") location.hash = "#/";
  });
  // En el móvil solo cuenta el ancho: la altura cambia al deslizar.
  var espera;
  addEventListener("resize", function () {
    if (innerWidth === ancho && (ancho < 768 || innerHeight === altura)) return;
    ancho = innerWidth; altura = innerHeight;
    clearTimeout(espera);
    espera = setTimeout(function () {
      (enInicio(activa) ? inicio : piezas[activa]).dibujar();
      dibujados.forEach(function (el) { if (el.clientWidth) Web.graficos[el.dataset.grafico](el, datos, false); });
    }, 150);
  });
})();

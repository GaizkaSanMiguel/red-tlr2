/* Piezas pequeñas que comparten todas las páginas: apunte junto al ratón, buscador, hilo lateral y cifras que ruedan. */

// --- Apunte: un título y una línea junto al puntero. Sin evento, se esconde. ---
Web.apunte = (function () {
  var caja = document.createElement("div"), titulo = document.createElement("b"), detalle = document.createElement("span");
  caja.id = "apunte"; caja.setAttribute("aria-hidden", "true");
  caja.append(titulo, detalle);
  document.body.append(caja);
  function esconder() { caja.classList.remove("ver"); }
  addEventListener("scroll", esconder, { passive: true });
  addEventListener("hashchange", esconder);
  addEventListener("pointerdown", esconder, true);
  return function (e, t, d) {
    if (!e) return esconder();
    titulo.textContent = t; detalle.textContent = d || "";
    var w = caja.offsetWidth, h = caja.offsetHeight, dedo = e.pointerType === "touch";
    var x = dedo ? e.clientX - w / 2 : e.clientX + 16, y = dedo ? e.clientY - h - 26 : e.clientY + 18;
    if (!dedo && x + w > innerWidth - 8) x = e.clientX - w - 14;
    if (y + h > innerHeight - 8) y = e.clientY - h - 14;
    caja.style.transform = "translate(" + Math.round(Math.max(8, Math.min(innerWidth - w - 8, x))) + "px," + Math.round(Math.max(8, y)) + "px)";
    caja.classList.add("ver");
  };
})();
// Pone un apunte a cada elemento de una selección de D3. texto(d) → [título, detalle]; alPasar(d) recibe null al salir.
Web.apuntar = function (sel, texto, alPasar) {
  sel.on("pointerenter.apunte", function (e, d) { if (alPasar) alPasar(d); })
    .on("pointermove.apunte", function (e, d) { var t = texto(d); Web.apunte(e, t[0], t[1]); })
    .on("pointerleave.apunte", function (e) { if (e.pointerType !== "touch") Web.apunte(null); if (alPasar) alPasar(null); });
};

Web.plural = function (n, uno, varios) { return Web.numero(n) + " " + (n === 1 ? uno : varios); };

// Cambia una cifra pasando por las intermedias.
Web.rodar = function (el, fin) {
  if (el.dataset.fin === String(fin)) return;
  el.dataset.fin = fin;
  var de = +el.textContent.replace(/\D/g, "") || 0;
  if (Web.sinMovimiento()) { d3.select(el).interrupt(); el.textContent = Web.numero(fin); return; }
  d3.select(el).transition().duration(500).ease(d3.easeCubicOut).tween("rodar", function () {
    return function (t) { el.textContent = Web.numero(Math.round(de + (fin - de) * t)); };
  });
};

Web.recientes = [];      // últimas proteínas elegidas en esta visita
/* --- Buscador de proteínas ---
   o.elegir(id); o.mirar(id o null): al recorrer la lista, el globo enseña cada una; o.valor(): texto al salir. */
Web.buscador = function (input, red, o) {
  var campo = document.createElement("div"), lista = document.createElement("ul"), tecla = document.createElement("kbd"), filas = [], activa = -1;
  campo.className = "campo"; lista.id = input.id + "-lista"; lista.hidden = true;
  lista.setAttribute("role", "listbox"); lista.setAttribute("aria-label", "Proteínas");
  tecla.textContent = "/"; tecla.setAttribute("aria-hidden", "true");
  var lupa = document.createElementNS("http://www.w3.org/2000/svg", "svg"), trazo = document.createElementNS("http://www.w3.org/2000/svg", "path");
  lupa.setAttribute("viewBox", "0 0 24 24"); lupa.setAttribute("aria-hidden", "true");
  trazo.setAttribute("d", "M16.5 16.5L21 21M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 0 1 15 0"); lupa.append(trazo);
  input.before(campo); var caja = document.createElement("div"), cartel = document.createElement("p");
  caja.className = "sugerencias"; caja.hidden = true; cartel.setAttribute("role", "status");
  caja.append(cartel, lista);
  campo.append(lupa, input, tecla, caja);
  [["role", "combobox"], ["aria-autocomplete", "list"], ["aria-expanded", "false"], ["aria-controls", lista.id], ["autocomplete", "off"], ["spellcheck", "false"], ["enterkeyhint", "search"]]
    .forEach(function (a) { input.setAttribute(a[0], a[1]); });
  var orden = red.nodos.slice().sort(function (a, b) { return b.vecinas.length - a.vecinas.length; });

  function activar(i, conTeclas) {
    activa = i;
    Array.from(lista.children).forEach(function (li, j) { li.setAttribute("aria-selected", j === i); });
    if (i < 0 || !filas.length) { input.removeAttribute("aria-activedescendant"); return; }
    input.setAttribute("aria-activedescendant", lista.children[i].id);
    if (conTeclas) lista.children[i].scrollIntoView({ block: "nearest", behavior: "instant" });
    o.mirar(filas[i].id);
  }
  // Al entrar en un campo ya relleno se ofrece la lista entera, no solo lo que ya está puesto.
  function abrir(entrando) {
    var t = entrando === true && input.value === o.valor() ? "" : input.value.trim().toUpperCase();
    var empiezan = orden.filter(function (n) { return n.id.startsWith(t); });
    filas = empiezan.concat(t ? orden.filter(function (n) { return n.id.indexOf(t) > 0; }) : []).slice(0, 6);
    // Sin escribir nada: primero las que se han mirado hace poco. Sin resultados: las que más se parecen.
    var titulo = "", recientes = Web.recientes.map(function (id) { return red.nodos.find(function (n) { return n.id === id; }); }).filter(Boolean);
    if (!t && o.todas) { titulo = "Las " + red.nodos.length + ", de la A a la Z. También puedes escribir."; filas = red.nodos.slice().sort(function (a, b) { return d3.ascending(a.id, b.id); }); }
    else if (!t) { titulo = recientes.length ? "Vistas hace poco" : "Las más conectadas"; filas = recientes.concat(orden.filter(function (n) { return !recientes.includes(n); })).slice(0, recientes.length || 6); }
    else if (!filas.length) {
      for (var l = t.length - 1; l > 0 && !filas.length; l--) filas = orden.filter(function (n) { return n.id.startsWith(t.slice(0, l)); }).slice(0, 4);
      titulo = t + " no está en la red." + (filas.length ? " Quizá buscas:" : " Prueba con otro nombre.");
      t = "";
    }
    lista.replaceChildren();
    cartel.textContent = titulo; cartel.hidden = !titulo;
    filas.forEach(function (n, i) {
      var li = document.createElement("li"), punto = document.createElement("i"), nombre = document.createElement("b"), num = document.createElement("span");
      li.id = lista.id + "-" + i; li.setAttribute("role", "option");
      punto.style.background = Web.COLOR_TIPO[n.tipo];
      // La parte que coincide con lo escrito va subrayada.
      var en = Math.max(0, n.id.indexOf(t)), marca = document.createElement("u");
      marca.textContent = t; nombre.append(n.id.slice(0, en), marca, n.id.slice(en + t.length));
      num.textContent = Web.plural(n.vecinas.length, "conexión", "conexiones");
      li.append(punto, nombre, num);
      li.addEventListener("pointermove", function () { if (activa !== i) activar(i); });
      li.addEventListener("click", function () { elegir(i); });
      lista.append(li);
    });
    caja.hidden = lista.hidden = false; input.setAttribute("aria-expanded", "true");
    activar(t && filas.length ? 0 : -1);
  }
  function cerrar() {
    if (lista.hidden) return;
    caja.hidden = lista.hidden = true; activa = -1;
    input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant");
  }
  function elegir(i) {
    var id = filas[i].id;
    Web.recientes = [id].concat(Web.recientes.filter(function (x) { return x !== id; })).slice(0, 5);
    Web.medir("search", { search_term: id });
    cerrar(); o.elegir(id); input.value = o.valor(); }

  caja.addEventListener("pointerdown", function (e) { e.preventDefault(); });     // el foco se queda en el campo
  input.addEventListener("focus", function () { input.select(); abrir(true); });
  input.addEventListener("click", function () { if (lista.hidden) abrir(true); });
  input.addEventListener("input", function () { abrir(); });
  input.addEventListener("blur", function () { if (!lista.hidden) { cerrar(); o.mirar(null); } input.value = o.valor(); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (lista.hidden) return abrir(true);
      if (filas.length) activar((activa + (e.key === "ArrowDown" ? 1 : activa < 0 ? 0 : -1) + filas.length) % filas.length, true);
    } else if (e.key === "Enter" && activa >= 0) { e.preventDefault(); elegir(activa); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (lista.hidden) input.blur(); else { cerrar(); o.mirar(null); } }
  });
};
// La tecla «/» lleva al buscador del apartado abierto.
addEventListener("keydown", function (e) {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(document.activeElement.tagName) || document.querySelector("dialog[open]")) return;
  var campo = document.querySelector(".abierta:not([hidden]) [role=combobox]");
  if (campo) { e.preventDefault(); campo.focus(); }
});

/* --- Hilo lateral ---
   Hace de barra de deslizar: un punto por sección y una cuenta que se puede arrastrar.
   Cada punto toma el color de la franja que tiene detrás, y la cabecera también. */
Web.hilo = (function () {
  var nav = Web.$("hilo"), avance = Web.$("recorrido"), cuenta = Web.$("cuenta-hilo"), meta = document.querySelector("meta[name=theme-color]");
  var puntos = [], zonas = [], cabecera = null, pendiente = false, agarre = null, raiz = document.documentElement;
  raiz.classList.add("con-hilo");
  // Flechas para subir y bajar de sección en sección.
  var lugar = 0, rumbo = 0, pulsada = -9999, flechas = [["sube", "M6 15l6-6 6 6", -1], ["baja", "M6 9l6 6 6-6", 1]].map(function (f) {
    var b = document.createElement("button"), t = document.createElement("span");
    b.type = "button"; b.className = "flecha " + f[0];
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + f[1] + '"/></svg>';
    b.append(t);
    b.addEventListener("click", function () { // Varios clics seguidos se suman, aunque la página aún se esté moviendo.
      var m = metas(), ya = performance.now(), desde = ya - pulsada < 900 ? rumbo : lugar;
      pulsada = ya; rumbo = Math.max(0, Math.min(m.length - 1, desde + f[2])); llegarA(rumbo, m); });
    nav.append(b);
    return { boton: b, texto: t, paso: f[2] };
  });

  var propio = null;      // en la portada, ella misma anima el paso de un apartado a otro
  function llegarA(i, m) { if (propio) propio(i); else scrollTo({ top: m[i] }); }
  function maximo() { return Math.max(1, raiz.scrollHeight - innerHeight); }
  function metas() {
    var m = maximo(), y = scrollY;
    return puntos.map(function (p, i) { return i === 0 ? 0 : i === puntos.length - 1 ? m : Math.min(m, p.el.getBoundingClientRect().top + y - (cabecera ? 60 : 0)); });
  }
  function pintar() {
    pendiente = false;
    if (!puntos.length) return;
    var m = metas(), n = puntos.length - 1, i = Math.max(0, Math.min(n - 1, d3.bisectRight(m, scrollY) - 1));
    var f = (i + Math.max(0, Math.min(1, (scrollY - m[i]) / Math.max(1, m[i + 1] - m[i])))) / n;
    var caja = nav.getBoundingClientRect(), alto = caja.height - 40, aqui = Math.round(f * n);      // los puntos van de 20 px a alto + 20
    var cajas = zonas.map(function (z) { var c = z.el.getBoundingClientRect(); return { a: c.top, b: c.bottom, z: z }; });
    var en = function (y) { if (!cabecera) return zonas[aqui]; var c = cajas.find(function (c) { return y >= c.a && y < c.b; }); return c ? c.z : null; };
    var tenir = function (el, y) { var z = en(y); el.style.setProperty("--c", z ? z.tinta : "var(--tinta)"); el.style.setProperty("--cf", z ? z.fondo : "var(--hoja, #fff)"); };
    puntos.forEach(function (p, j) {
      tenir(p.boton, caja.top + 20 + alto * j / n);
      p.boton.classList.toggle("aqui", j === aqui);
      if (j === aqui) p.boton.setAttribute("aria-current", "step"); else p.boton.removeAttribute("aria-current");
    });
    lugar = aqui;
    flechas.forEach(function (x) {
      var d = puntos[aqui + x.paso];
      tenir(x.boton, x.paso < 0 ? caja.top - 24 : caja.bottom + 24);
      x.boton.disabled = !d;
      x.texto.textContent = d ? (x.paso < 0 ? "Subir: " : "Bajar: ") + d.boton.textContent : "";
    });
    tenir(cuenta, caja.top + 20 + alto * f);
    cuenta.style.transform = "translateY(" + alto * f + "px)";
    avance.style.clipPath = "inset(0 0 " + (1 - f) * 100 + "% 0)";
    raiz.style.setProperty("--avance", scrollY / maximo());
    // La línea cambia de color justo donde cambia la franja.
    nav.style.setProperty("--linea", !cabecera ? zonas[aqui].tinta : "linear-gradient(" + cajas.map(function (c) {
      var t = caja.top + 20; return c.z.tinta + " " + (c.a - t) + "px " + (c.b - t) + "px";
    }).join(",") + ")");
    var z = en(62) || zonas[0];
    meta.content = z.fondo;
    if (!cabecera) return;
    cabecera.style.setProperty("--fondo", z.fondo); cabecera.style.setProperty("--tinta", z.tinta);
    raiz.style.setProperty("--tinta", z.tinta);
  }
  function pedir() { if (!pendiente) { pendiente = true; requestAnimationFrame(pintar); } }
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", pedir);
  // Si cambia la altura de la página (gráficos que se dibujan), también.
  new ResizeObserver(pedir).observe(document.body);

  // Arrastrar: de la altura del puntero a la posición de la página, sección a sección.
  function llevar(y) {
    var caja = nav.getBoundingClientRect(), n = puntos.length - 1, m = metas();
    var f = Math.max(0, Math.min(1, (y - agarre.desfase - caja.top - 20) / (caja.height - 40))) * n, i = Math.min(n - 1, Math.floor(f));
    scrollTo({ top: m[i] + (m[i + 1] - m[i]) * (f - i), behavior: "instant" });
  }
  nav.addEventListener("pointerdown", function (e) {
    if (e.button) return;
    var c = cuenta.getBoundingClientRect(), medio = c.top + c.height / 2;
    agarre = { y: e.clientY, id: e.pointerId, desfase: Math.abs(e.clientY - medio) < 14 ? e.clientY - medio : 0, activo: false };
  });
  nav.addEventListener("pointermove", function (e) {
    if (!agarre) return;
    if (!agarre.activo && Math.abs(e.clientY - agarre.y) > 3) { agarre.activo = true; nav.setPointerCapture(agarre.id); nav.classList.add("arrastrando"); }
    if (agarre.activo) llevar(e.clientY);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (t) {
    addEventListener(t, function () { agarre = null; nav.classList.remove("arrastrando"); });
  });

  return {
    pintar: pintar,
    // paradas: elementos por los que pasa el hilo; articulo: el apartado abierto, o null en el recorrido.
    poner: function (paradas, articulo, colores, ir) {
      propio = ir || null;
      puntos.forEach(function (p) { p.boton.remove(); });
      nav.hidden = !paradas.length;
      nav.style.setProperty("--n", paradas.length);
      cabecera = articulo && articulo.querySelector(".cabecera");
      zonas = articulo ? paradas.map(function (el) { var s = getComputedStyle(el); return { el: el, fondo: s.backgroundColor, tinta: s.color }; }) : paradas.map(function (el, i) { return { el: el, fondo: colores[i].fondo, tinta: colores[i].tinta }; });
      puntos = paradas.map(function (el, i) {
        var b = document.createElement("button"), t = document.createElement("span"), h = el.querySelector("h1, h2");
        b.type = "button";
        t.textContent = i === 0 ? (articulo ? "Arriba" : "Inicio") : el.matches(".siguiente") ? "Siguiente apartado" : h.textContent;
        b.append(t);
        b.addEventListener("click", function () { llegarA(i, metas()); });
        nav.append(b);
        return { el: el, boton: b };
      });
      if (paradas.length) pintar();
    }
  };
})();

/* «Hay más abajo»: una lengüeta con el color de la sección siguiente, pegada al borde de la pantalla.
   Dice qué viene y cuánto queda. Se esconde al empezar a bajar y vuelve si se sube del todo. */
Web.sigue = (function () {
  var b = document.createElement("button"), t = document.createElement("span"), d = document.createElement("small"), destino = null;
  b.type = "button"; b.id = "sigue"; b.hidden = true;
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var cuantas = document.createElement("b"); t.append(cuantas, d); b.prepend(t);
  Web.$("hilo").before(b);
  function mirar() { b.classList.toggle("fuera", scrollY > 60); }
  addEventListener("scroll", mirar, { passive: true });
  b.addEventListener("click", function () { destino.scrollIntoView(); });
  return function (articulo) {
    var f = articulo ? Array.from(articulo.querySelectorAll(".franja")) : [];
    b.hidden = !f.length;
    if (!f.length) return;
    destino = f[0];
    var s = getComputedStyle(destino);
    b.style.setProperty("--fondo", s.backgroundColor); b.style.setProperty("--tinta", s.color);
    cuantas.textContent = "Sigue bajando: hay " + Web.plural(f.length, "sección", "secciones") + " más";
    d.textContent = destino.querySelector("h2").textContent;
    mirar();
  };
})();

// Los «?» explican un término junto al sitio donde aparece.
document.querySelectorAll(".ayudita").forEach(function (b) {
  function ver(e) {
    var c = b.getBoundingClientRect();
    Web.apunte({ clientX: c.left + c.width / 2, clientY: c.top, pointerType: "touch" }, b.dataset.titulo, b.dataset.texto);
    if (e.type === "click") Web.medir("select_content", { content_type: "ayuda", content_id: b.dataset.titulo });
  }
  ["pointerenter", "focus", "click"].forEach(function (t) { b.addEventListener(t, ver); });
  ["pointerleave", "blur"].forEach(function (t) { b.addEventListener(t, function () { Web.apunte(null); }); });
});

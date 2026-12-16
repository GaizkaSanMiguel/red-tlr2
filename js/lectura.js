/* Cada gráfico se explica solo: qué pregunta responde, cómo se lee, qué se ve y qué no dice, con su unidad, su fuente
   y las cifras en una tabla. Las frases con números se calculan con los datos, así que cambian con ellos. */
(function () {
  var dec = Web.decimal, REDES = "STRING, BioGRID, SIGNOR y el fichero del cliente";
  function pct(a, b) { return Math.round(a / b * 100) + " %"; }
  function grado(d, id) { return d.red.porId.get(id).vecinas.length; }
  function porGrado(d) { return d.red.nodos.slice().sort(function (a, b) { return b.vecinas.length - a.vecinas.length; }); }
  function altas(n) { return n.vecinas.filter(function (v) { return v.arista.score >= 0.7; }).length; }
  function enumerar(l) { return l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " y " + l[l.length - 1]; }

  var L = Web.lecturas = {
    zonas: function (d) {
      var todas = d.red.nodos, en = function (z) { return todas.filter(function (n) { return n.localizacion === z; }).length; };
      return {
        pregunta: "¿En qué parte de la célula trabaja cada proteína?",
        leer: "Un punto es una proteína y su color, el tipo. Cuantos más puntos tiene un grupo, más proteínas trabajan ahí.",
        ver: en("membrana") + " de " + todas.length + " están en la membrana, el " + pct(en("membrana"), todas.length) + ". En el núcleo solo hay " + en("nucleo") + ".",
        limite: "Muchas proteínas están en varios sitios. Aquí se cuenta uno solo, con una regla provisional.",
        unidad: "proteínas", fuente: "UniProt",
        columnas: ["Zona", "Proteínas", "Del total"],
        filas: [["exterior", "Fuera de la célula"], ["membrana", "Membrana"], ["citoplasma", "Citoplasma"], ["nucleo", "Núcleo"], ["sin dato", "Sin dato"]]
          .map(function (z) { return [z[1], en(z[0]), pct(en(z[0]), todas.length)]; })
      };
    },
    vecinas: function (d) {
      var v = d.red.porId.get("IL10").vecinas.slice().sort(function (a, b) { return b.arista.score - a.arista.score; });
      var n = v.filter(function (x) { return x.arista.score >= 0.7; }).length;
      return {
        pregunta: "¿Con qué proteínas se relaciona IL10?",
        leer: "IL10 está en el centro. Cuanto más cerca queda una proteína, más confianza tiene la conexión. La línea gruesa la recogen más fuentes; la discontinua, solo el fichero del cliente.",
        ver: "IL10 tiene " + v.length + " conexiones y " + n + " llegan a 0,70. La más segura es con " + v[0].id + ", con " + dec(v[0].arista.score) + ". " + v.filter(function (x) { return !x.arista.fuentes.length; }).length + " solo constan en el fichero del cliente.",
        limite: "El lado en el que cae cada una no significa nada, solo la distancia. Las de menos de 0,40 se quedan en el borde.",
        unidad: "confianza, de 0 a 1", fuente: REDES,
        columnas: ["Proteína", "Confianza", "Fuentes"],
        filas: v.map(function (x) { return [x.id, dec(x.arista.score), Web.textoFuentes(x.arista)]; })
      };
    },
    conexiones: function (d) {
      var l = porGrado(d).slice(0, 12);
      return {
        pregunta: "¿Qué proteínas tienen más conexiones?",
        leer: "Cada línea empieza en cero y su largo son las conexiones de esa proteína. A eso se le llama grado.",
        ver: l[0].id + " tiene " + l[0].vecinas.length + ". Le siguen " + l[1].id + ", con " + l[1].vecinas.length + ", y " + l[2].id + ", con " + l[2].vecinas.length + ".",
        limite: "Más grado no es más peligro. Las proteínas más estudiadas acumulan más conexiones registradas.",
        unidad: "conexiones por proteína", fuente: REDES,
        columnas: ["Proteína", "Conexiones", "Con confianza alta"],
        filas: l.map(function (n) { return [n.id, n.vecinas.length, altas(n)]; })
      };
    },
    confianza: function (d) {
      var s = d.red.aristas.map(function (a) { return a.score; }), t = [[0, 0.4, "Baja"], [0.4, 0.7, "Media"], [0.7, 0.9, "Alta"], [0.9, 1.01, "Muy alta"]];
      var en = function (x) { return s.filter(function (v) { return v >= x[0] && v < x[1]; }).length; };
      return {
        pregunta: "¿Cuánto nos podemos fiar de las conexiones?",
        leer: "Abajo está la confianza, de 0 a 1. Cada barra reúne las conexiones con una confianza parecida y su altura dice cuántas son. En azul fuerte, desde 0,70.",
        ver: en(t[3]) + " conexiones pasan de 0,90, el " + pct(en(t[3]), s.length) + ". Por debajo de 0,40 quedan " + en(t[0]) + ".",
        limite: "Una confianza baja no prueba que la conexión sea falsa: dice que tiene poco respaldo.",
        unidad: "número de conexiones", fuente: REDES,
        columnas: ["Confianza", "Conexiones", "Del total"],
        filas: t.map(function (x) { return [x[2] + (x[0] === 0.9 ? ", desde 0,90" : ", de " + dec(x[0]) + " a " + dec(x[1])), en(x), pct(en(x), s.length)]; })
      };
    },
    celula: function (d) {
      var corto = d.rutas.rutas.slice().sort(function (a, b) { return a.pasos.length - b.pasos.length; })[0];
      return {
        pregunta: "¿Por qué zonas de la célula pasa cada camino?",
        leer: "Sigue los números. El punto lleno es el sitio principal de la proteína y los huecos, otros sitios donde también está.",
        ver: "De TLR2 a IL10, el camino más corto tiene " + (corto.pasos.length - 1) + " pasos: " + corto.pasos.join(", ") + ". El más fiable da más vuelta, pero con conexiones más seguras.",
        limite: "Una conexión no tiene dirección. El orden lo ponemos nosotros para leer el camino.",
        unidad: "pasos entre proteínas", fuente: REDES + "; las zonas, de UniProt",
        columnas: ["Camino", "Pasos", "Proteínas"],
        filas: d.rutas.rutas.map(function (r) { return [r.nombre, r.pasos.length - 1, r.pasos.join(", ")]; })
      };
    },
    caida: function (d) {
      var red = d.red, fuera = new Set(), filas = [], total = Web.alcanzables(red, fuera).size - 1, quedan;
      for (var k = 0; k <= 40; k++) {
        if (k) fuera.add(Web.masConectada(red, fuera).id);
        quedan = Web.alcanzables(red, fuera).size - 1;
        if (k % 5 === 0) filas.push([k, total - k, quedan, total - k - quedan]);
      }
      var diez = filas[2], fin = filas[8];
      return {
        pregunta: "¿Cuántas proteínas hay que quitar para que la red se rompa?",
        leer: "De izquierda a derecha quitamos cada vez más. La línea discontinua son las que quedan y la gruesa, las que aún llegan a TLR2. La distancia entre las dos son las que se quedan aisladas.",
        ver: "Con 10 quitadas, " + diez[2] + " de las " + diez[1] + " que quedan siguen llegando a TLR2. Con 40, llegan " + fin[2] + " de " + fin[1] + ".",
        limite: "Que exista un camino no significa que la célula siga funcionando.",
        unidad: "proteínas", fuente: REDES,
        columnas: ["Quitadas", "Quedan", "Llegan a TLR2", "Aisladas"], filas: filas
      };
    },
    golpe: function (d) {
      var red = d.red, unidas = Web.alcanzables(red, new Set());
      var l = red.nodos.filter(function (n) { return n.id !== "TLR2" && unidas.has(n.id); }).map(function (n) {
        return { id: n.id, x: n.vecinas.length, y: unidas.size - 1 - Web.alcanzables(red, new Set([n.id])).size };
      });
      var dejan = l.filter(function (p) { return p.y > 0; }).sort(function (a, b) { return b.y - a.y || b.x - a.x; }), nf = l.find(function (p) { return p.id === "NFKB1"; });
      return {
        pregunta: "¿Duele más perder a la más conectada?",
        leer: "Hacia la derecha, las que tienen más conexiones. Hacia arriba, las que dejan a más proteínas aisladas al quitarlas. Las peligrosas están arriba.",
        ver: "NFKB1 pierde " + nf.x + " conexiones y deja aisladas a " + (nf.y || "cero") + ". " + (dejan.length ? enumerar(dejan.map(function (p) { return p.id; })) + " sí dejan a alguna." : ""),
        limite: "Solo mide si la red sigue unida. Para hablar de peligro en la célula harían falta experimentos.",
        unidad: "proteínas, quitando una cada vez", fuente: REDES,
        columnas: ["Proteína quitada", "Conexiones perdidas", "Proteínas aisladas"],
        filas: dejan.concat(dejan.indexOf(nf) < 0 ? [nf] : []).map(function (p) { return [p.id, p.x, p.y]; })
      };
    },
    combinaciones: function (d) {
      var c = d.solapamiento.combinaciones_tlr2, total = d3.sum(c, function (x) { return x.n; });
      var tres = c.find(function (x) { return x.fuentes.length === 3; });
      return {
        pregunta: "¿Las bases de datos dicen lo mismo?",
        leer: "Cada columna es una combinación de fuentes. Los puntos de abajo dicen cuáles y la barra, cuántas conexiones comparten. Blanca si coinciden varias, azul si solo hay una.",
        ver: "Las tres bases coinciden en " + tres.n + " de " + total + " conexiones, el " + pct(tres.n, total) + ". La columna más alta es de " + enumerar(c[0].fuentes) + " a solas, con " + c[0].n + ".",
        limite: "No coincidir no es contradecirse. Cada base recoge cosas distintas.",
        unidad: "conexiones de la red de TLR2", fuente: REDES,
        columnas: ["Dónde aparece", "Conexiones", "Del total"],
        filas: c.map(function (x) { return [x.fuentes[0] === "Solo cliente" ? "Solo en el fichero del cliente" : enumerar(x.fuentes), x.n, pct(x.n, total)]; })
      };
    },
    tamanos: function (d) {
      var f = d.solapamiento.fuentes.slice().sort(function (a, b) { return b.aristas - a.aristas; }), m = f[0], u = f[f.length - 1];
      return {
        pregunta: "¿Cuánto aporta cada fuente?",
        leer: "Compara superficies, no anchos: un círculo con el doble de área tiene el doble de conexiones.",
        ver: m.fuente + " tiene " + Web.numero(m.aristas) + " conexiones y el fichero del cliente, " + Web.numero(u.aristas) + ". Es unas " + Web.numero(Math.round(m.aristas / u.aristas)) + " veces mayor.",
        limite: "Más conexiones no es mejor calidad. Además, el fichero del cliente solo mira alrededor de TLR2.",
        unidad: "conexiones, con los filtros del equipo", fuente: REDES,
        columnas: ["Fuente", "Conexiones", "Proteínas"],
        filas: f.map(function (x) { return [x.fuente, Web.numero(x.aristas), Web.numero(x.proteinas)]; })
      };
    }
  };

  // Escribe la lectura de un gráfico al final de su franja.
  Web.explicar = function (hueco, clave, datos) {
    var t = L[clave](datos), caja = d3.select(hueco).append("div").attr("class", "lectura");
    [["La pregunta", t.pregunta], ["Cómo se lee", t.leer], ["Qué se ve", t.ver], ["Qué no dice", t.limite]].forEach(function (b) {
      var c = caja.append("div");
      c.append("h3").text(b[0]);
      c.append("p").text(b[1]);
    });
    caja.append("p").attr("class", "origen").text("Unidad: " + t.unidad + ". Fuente: " + t.fuente + ".");
    var mas = caja.append("details");
    mas.append("summary").text("Ver las cifras en una tabla");
    var tabla = mas.append("div").attr("class", "tabla-cifras").attr("tabindex", 0).attr("role", "region").attr("aria-label", "Cifras: " + t.pregunta).append("table");
    tabla.append("caption").attr("class", "visually-hidden").text(t.pregunta);
    tabla.append("thead").append("tr").selectAll("th").data(t.columnas).join("th").attr("scope", "col").text(String);
    tabla.append("tbody").selectAll("tr").data(t.filas).join("tr").each(function (f) {
      d3.select(this).selectAll("td").data(f).join(function (e) { return e.append(function (v, i) { return document.createElement(i ? "td" : "th"); }); })
        .attr("scope", function (v, i) { return i ? null : "row"; }).text(String);
    });
  };

  /* Cómo se lee un grafo, con ocho proteínas de verdad y todas las conexiones que hay entre ellas. */
  var SITIO = { TLR2: [0.04, 0.54], CD14: [0.14, 0.04], MYD88: [0.34, 0.26], TRAF6: [0.62, 0.02], NFKB1: [0.62, 0.45], EGFR: [0.34, 0.95], IL6: [0.88, 0.4], IL10: [0.96, 0.95] };
  var RUTA = ["TLR2", "NFKB1", "IL6", "IL10"], elegido = 0;
  function enRuta(a) { return RUTA.some(function (p, i) { return i && (a.source === p && a.target === RUTA[i - 1] || a.target === p && a.source === RUTA[i - 1]); }); }
  function toca(a) { return a.source === "TLR2" || a.target === "TLR2"; }
  function conceptos(d) {
    var vecinas = d.red.porId.get("TLR2").vecinas.map(function (v) { return v.id; });
    return [
      { nombre: "Nodo", texto: "Cada punto. Aquí es una proteína y el color dice de qué tipo.", nodo: function () { return true; }, arista: function () { return false; } },
      { nombre: "Arista", texto: "Cada línea. Alguna fuente relaciona esas dos proteínas. No tiene flecha: no dice cuál actúa sobre la otra.", nodo: function () { return false; }, arista: function () { return true; } },
      { nombre: "Vecinas", texto: "Las que están unidas directamente. Estas son las de TLR2 en este dibujo.", nodo: function (id) { return id === "TLR2" || vecinas.indexOf(id) >= 0; }, arista: toca },
      { nombre: "Grado", texto: "Cuántas vecinas tiene una proteína. TLR2 tiene " + grado(d, "TLR2") + " en la red completa.", nodo: function (id) { return id === "TLR2"; }, arista: toca, grado: true },
      { nombre: "Camino", texto: "Ir de una proteína a otra por las líneas. De TLR2 a IL10, este tiene " + (RUTA.length - 1) + " pasos.", nodo: function (id) { return RUTA.indexOf(id) >= 0; }, arista: enRuta },
      { nombre: "Predicción", texto: "Una arista que todavía no está en los datos y que un modelo propone. Se dibuja discontinua. Esta es solo un ejemplo.", nodo: function (id) { return id === "TLR2" || id === "IL10"; }, arista: function () { return false; }, posible: true }
    ];
  }
  Web.graficos.conceptos = function (el, datos) {
    var lista = conceptos(datos), w = el.clientWidth, h = Math.max(320, Math.min(480, w * 0.66)), P = Web.PALETA;
    var px = function (id) { return 34 + SITIO[id][0] * (w - 68); }, py = function (id) { return 34 + SITIO[id][1] * (h - 78); };
    var svg = d3.select(el).attr("viewBox", [0, 0, w, h]).style("height", h + "px").attr("role", "img");
    svg.selectAll("*").remove();
    var l = svg.append("g").selectAll("line").data(datos.red.aristas.filter(function (a) { return SITIO[a.source] && SITIO[a.target]; })).join("line")
      .attr("x1", function (a) { return px(a.source); }).attr("y1", function (a) { return py(a.source); })
      .attr("x2", function (a) { return px(a.target); }).attr("y2", function (a) { return py(a.target); }).attr("stroke", P.azul);
    var posible = svg.append("path").attr("d", "M" + px("TLR2") + "," + py("TLR2") + "Q" + w * 0.42 + "," + h * 0.86 + " " + px("IL10") + "," + py("IL10"))
      .attr("fill", "none").attr("stroke", "#b3261e").attr("stroke-width", 4).attr("stroke-dasharray", "9 8");
    var g = svg.append("g").selectAll("g").data(Object.keys(SITIO)).join("g").attr("transform", function (id) { return "translate(" + px(id) + "," + py(id) + ")"; });
    g.append("circle").attr("fill", function (id) { return Web.COLOR_TIPO[datos.red.porId.get(id).tipo]; }).attr("stroke", P.tinta).attr("stroke-width", 1.5);
    g.append("text").attr("y", 38).attr("text-anchor", "middle").attr("font-weight", 600).attr("font-size", 16).text(String);
    var cuenta = g.append("text").attr("y", 6).attr("text-anchor", "middle").attr("font-weight", 600).attr("font-size", 16);
    var botones = d3.select(el.closest(".franja")).select(".conceptos").selectAll("button").data(lista).join(function (e) {
      var b = e.append("button").attr("type", "button");
      b.append("b").text(function (c) { return c.nombre; });
      b.append("span").text(function (c) { return c.texto; });
      return b;
    }).on("click", function (e, c) { ver(lista.indexOf(c)); });
    function ver(i) {
      elegido = i;
      var c = lista[i];
      botones.attr("aria-pressed", function (b, j) { return String(j === i); });
      svg.attr("aria-label", c.nombre + ". " + c.texto);
      l.attr("stroke-width", function (a) { return c.arista(a) ? 5 : 2; }).attr("stroke-opacity", function (a) { return c.arista(a) ? 1 : 0.22; });
      g.style("opacity", function (id) { return c.nodo(id) ? 1 : 0.35; });
      g.select("circle").attr("r", function (id) { return (c.nodo(id) ? 20 : 13) * (w < 480 ? 0.8 : 1); });
      cuenta.text(function (id) { return c.grado && id === "TLR2" ? grado(datos, id) : c.nombre === "Camino" && RUTA.indexOf(id) >= 0 ? RUTA.indexOf(id) + 1 : ""; });
      posible.style("opacity", c.posible ? 1 : 0);
    }
    ver(elegido);
  };
})();

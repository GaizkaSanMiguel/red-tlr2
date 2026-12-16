/* Utilidades compartidas. Cada pieza se registra en Web.piezas con abrir(parametro) y dibujar(). */
var Web = { piezas: {} };

// Colores de protoqsar.com (cielo, medio y azul). «noche» y «tinta» son el mismo azul, oscurecido.
Web.PALETA = { blanco: "#ffffff", claro: "#eaf6f9", cielo: "#88d4e2", medio: "#5aa5c3", azul: "#0078a8", noche: "#053a4c", tinta: "#052b38" };

Web.COLOR_TIPO = {
  "Receptor": "#5ab4e5", "Adaptador": "#6fcf97", "Quinasa": "#f2c94c",
  "Factor de transcripción": "#ef6b6b", "Citoquina": "#c39bff",
  "Chaperona": "#e3e9ee", "Otra": "#8fa3b5", "Sin ficha UniProt": "#71869b"
};
Web.ZONA = { exterior: "fuera de la célula", secretada: "fuera de la célula", membrana: "membrana", citoplasma: "citoplasma", nucleo: "núcleo" };
Web.COLOR_FUENTE = {
  "STRING": "var(--string)", "BioGRID": "var(--biogrid)", "SIGNOR": "var(--signor)",
  "Solo cliente": "var(--cliente)", "Cliente": "var(--cliente)"
};

Web.$ = function (id) { return document.getElementById(id); };
Web.minuscula = function (t) { return t.toLowerCase().replace("uniprot", "UniProt"); };
// Separador de miles siempre visible (el formato «es» lo omite en números de 4 cifras).
Web.numero = new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format;
Web.decimal = function (x) { return x.toFixed(2).replace(".", ","); };
Web.sinMovimiento = function () { return matchMedia("(prefers-reduced-motion: reduce)").matches; };
Web.textoFuentes = function (a) { return a.fuentes.length ? a.fuentes.join(", ") : "solo el fichero del cliente"; };

// Proteínas con algún camino hasta TLR2 sin pasar por las quitadas (un Set con sus nombres).
Web.alcanzables = function (red, fuera) {
  var vistas = new Set(["TLR2"]), cola = ["TLR2"];
  while (cola.length) {
    red.porId.get(cola.pop()).vecinas.forEach(function (v) {
      if (!vistas.has(v.id) && !fuera.has(v.id)) { vistas.add(v.id); cola.push(v.id); }
    });
  }
  return vistas;
};
// La más conectada de las que quedan, sin contar TLR2.
Web.masConectada = function (red, fuera) {
  var grado = function (n) { return n.vecinas.filter(function (v) { return !fuera.has(v.id); }).length; };
  return d3.greatest(red.nodos.filter(function (n) { return n.id !== "TLR2" && !fuera.has(n.id); }), function (a, b) { return grado(a) - grado(b); });
};

/* Medición con GA4 a través de Google Tag Manager. Aquí solo se preparan los eventos: no se envía nada
   hasta que el equipo añada su contenedor de GTM (y el aviso de cookies que eso exige).
   La web es una sola página, así que cada apartado se anota como una página vista propia.
   Los nombres son los recomendados por GA4: page_view, search y select_content. */
window.dataLayer = window.dataLayer || [];
Web.medir = function (evento, datos) { dataLayer.push(Object.assign({ event: evento }, datos)); };

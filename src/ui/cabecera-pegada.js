// cabecera-pegada.js — qué queda de la cabecera al bajar (Ropa v2).
// Sin DOM: calcula y nada más. El cableado vive en src/main.js y el dibujo en
// src/ui/componentes/cabecera.css.
//
// Pedido de Nico (t_2ab2363e): arriba, la cabecera completa; al bajar quedan
// SÓLO el buscador y el botón de tema, fijo en su lugar. Las versiones
// anteriores le resultaron bruscas, y la causa se midió: la cabecera cambiaba
// de alto, así que todo el contenido de abajo se reacomodaba solo (hasta 30 px
// en un cuadro, y el scroll llegaba a retroceder).
//
// Ahora la cabecera NO cambia de alto nunca. Es `sticky` con un `top`
// negativo igual a lo que tiene que irse (título, subtítulo y cifras): esa
// parte sale por arriba exactamente al ritmo del dedo, sin animación propia,
// y el buscador queda pegado arriba. No hay umbrales ni estados: cada píxel de
// scroll mueve un píxel de cabecera.
//
// Ajuste de Nico (t_73cea6af): en Pedidos los chips de estado también quedan
// (es el filtro que usa todo el tiempo), y en Agenda, que no tiene buscador,
// queda el switch Calendario | Semanas junto al botón de tema.

/** Últimos píxeles de la subida en los que el buscador (o el switch de Agenda)
 *  se angosta para dejarle lugar al botón de tema. Antes de eso todavía está
 *  lejos del botón y no hace falta moverlo. */
export const TRAMO_FINAL = 60;

/** Lo que se angosta el buscador al quedar pegado: el botón (42) y aire (10). */
export const LUGAR_TEMA = 52;

const entre01 = n => Math.min(1, Math.max(0, n));

/**
 * Cuánto tiene que subir la cabecera para que quede sólo el buscador, alineado
 * con el centro del botón de tema.
 * `topBuscador` es la posición del buscador dentro de la cabecera,
 * `altoBuscador` su alto y `centroTema` la altura del centro del botón en la
 * pantalla. Sin buscador no sube nada: la cabecera se queda como está.
 */
export function subida({ hayBuscador, topBuscador, altoBuscador, centroTema }) {
  if (!hayBuscador) return 0;
  return Math.max(0, Math.round(topBuscador - (centroTema - altoBuscador / 2)));
}

/**
 * Agenda: no hay buscador; lo que queda es el switch Calendario | Semanas, que
 * vive en #main, debajo de la cabecera. La cabecera sube hasta dejar sólo una
 * franja del alto del switch centrada con el botón de tema (más `debajo`: el
 * relleno y el filete), y el switch se pega en esa franja (ver `topFila`).
 * El botón de tema es sticky DENTRO de la cabecera, así que la franja tiene
 * que alcanzar para él: con el switch de 47 px sobra (74 contra 71).
 */
export function subidaConFila({ altoCabecera, centroTema, altoFila, debajo }) {
  /* hacia abajo: medio píxel de más en la franja, nunca de menos */
  return Math.max(0, Math.floor(altoCabecera - (centroTema + altoFila / 2 + debajo)));
}

/** Dónde se pega el switch de Agenda: con el centro a la altura del botón. */
export function topFila(centroTema, altoFila) {
  return Math.round(centroTema - altoFila / 2);
}

/**
 * Cuánto se angosta el switch al pegarse para no pisar el botón de tema: el
 * botón y 10 px de aire, como el buscador, y sólo si de verdad lo pisaría (en
 * escritorio #main está centrado y el botón queda lejos: nada).
 * `fila` y `tema` son rectángulos; `fila.right` es el borde sin angostar.
 */
export function huecoTema(fila, tema, aire = 10) {
  return Math.max(0, Math.round(fila.right - tema.left + aire));
}

/**
 * ¿Algún texto de las tarjetas de cifras pasa por debajo del botón de tema al
 * subir? Las tarjetas suben en línea recta, así que alcanza con mirar en
 * horizontal: si un texto se cruza con la columna del botón (más `aire`), en
 * algún momento de la subida quedaría tapado. Pasa en Pedidos por debajo de
 * unos 350 px: el rótulo «Pedidos» de la tercera tarjeta termina 7 px adentro
 * del botón a 320 (t_543f40e9). En ese caso las cifras pasan POR ENCIMA del
 * botón, que es lo que se ve: el rótulo se lee entero mientras pasa.
 * `textos` y `tema` son rectángulos con left y right.
 */
export function temaDetras(textos, tema, aire = 4) {
  return textos.some(t => t.right > tema.left - aire && t.left < tema.right + aire);
}

/**
 * Cuánto del final de la subida ya se recorrió, de 0 a 1: guía el angostado del
 * buscador (o del switch de Agenda) y el desvanecido de las cifras. Con `reducir` (prefers-reduced-motion)
 * no hay intermedios: pasa de 0 a 1 de una vez al quedar pegado.
 */
export function avance(y, sube, reducir = false) {
  if (sube <= 0) return 0;
  const recorrido = Math.min(Math.max(0, y), sube);
  if (reducir) return recorrido >= sube ? 1 : 0;
  const tramo = Math.min(TRAMO_FINAL, sube);
  return entre01((recorrido - (sube - tramo)) / tramo);
}

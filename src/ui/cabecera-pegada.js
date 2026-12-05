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

/** Últimos píxeles de la subida en los que el buscador se angosta para dejarle
 *  lugar al botón de tema (y se van los chips, si hay). Antes de eso, el
 *  buscador todavía está lejos del botón y no hace falta moverlo. */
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
 * Lo que hay debajo del buscador (los chips de Pedidos) y también se va al
 * pegarse: se recorta la cabecera por abajo en esa medida.
 */
export function sobranteAbajo({ hayBuscador, altoCabecera, finBuscador, rellenoAbajo }) {
  if (!hayBuscador) return 0;
  return Math.max(0, Math.round(altoCabecera - finBuscador - rellenoAbajo));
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
 * buscador y la salida de los chips. Con `reducir` (prefers-reduced-motion)
 * no hay intermedios: pasa de 0 a 1 de una vez al quedar pegado.
 */
export function avance(y, sube, reducir = false) {
  if (sube <= 0) return 0;
  const recorrido = Math.min(Math.max(0, y), sube);
  if (reducir) return recorrido >= sube ? 1 : 0;
  const tramo = Math.min(TRAMO_FINAL, sube);
  return entre01((recorrido - (sube - tramo)) / tramo);
}

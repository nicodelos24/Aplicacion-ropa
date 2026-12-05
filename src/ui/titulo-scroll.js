// titulo-scroll.js — cuándo se va el título de la cabecera al bajar (Ropa v2).
// Sin DOM: decide y nada más. El cableado vive en src/main.js.
//
// Reemplaza a la cabecera que se compactaba (variantes de 76 y 80 px), que a
// Nico no le gustó. Ahora lo único que se mueve es el título «Ropa.» con su
// subtítulo: al bajar se pliega y al volver arriba reaparece.

/** Bajando más que esto, el título se va. */
export const UMBRAL_OCULTA = 40;

/** Y vuelve recién cerca de arriba. Con un solo límite, un dedo quieto justo en
 *  el borde haría aparecer y desaparecer el título sin parar. */
export const UMBRAL_MUESTRA = 8;

/** Lo que mide el título que se va (fila de 52 px + 12 de separación). */
export const ALTO_TITULO = 64;

/**
 * ¿El título tiene que estar oculto?
 * `oculto` es el estado actual, `y` el scroll y `recorrido` cuánto se puede
 * scrollear la página en total.
 *
 * El último dato evita un rebote real: al irse el título la página se acorta
 * 64 px. Si había menos que eso para scrollear, el navegador devuelve el scroll
 * a 0, el título vuelve, la página se alarga y así sin fin. En una página que
 * casi no scrollea, el título simplemente se queda.
 */
export function tituloOculto(oculto, y, recorrido = Infinity) {
  const posicion = Math.max(0, y);
  if (posicion <= UMBRAL_MUESTRA) return false;
  if (oculto) return true;
  if (recorrido < UMBRAL_OCULTA + ALTO_TITULO) return false;
  return posicion > UMBRAL_OCULTA;
}

// cartas.js — vista «Cartas» del inventario (Ropa v2, boceto 3785cf4).
// Un mazo: la prenda del frente completa y las siguientes asomando detrás.
// Se pasa arrastrando con el dedo, como un mazo de verdad.
//
// La decisión (qué carta está al frente, cuánto se arrastró, si el gesto
// alcanza para pasar) vive acá y es pura: se prueba sin navegador. El pintado
// reutiliza la tarjeta de producto del inventario, no inventa una superficie
// nueva.

/** Cuántas cartas se dibujan detrás de la del frente. Más de tres no se
 *  distinguen y cada una cuesta una capa de composición en el gesto. */
export const CARTAS_DETRAS = 3;

/** Desplazamiento entre cartas. El boceto traía 11 px y Nico pidió que la de
 *  atrás asome más: a 18 px se ve el borde entero de la siguiente y todavía
 *  entra el mazo completo a 320 px. */
export const DESPLAZAMIENTO = 18;

/** Giro de cada carta de atrás, en grados (el del boceto). */
export const GIRO = 3;

/** Fracción del ancho que hay que arrastrar para que pase la carta. Menos que
 *  esto se considera un titubeo y la carta vuelve a su lugar. */
export const UMBRAL_PASE = 0.28;

/** Arrastre, en px, a partir del cual el gesto es un pase y no un toque: por
 *  debajo se deja pasar el clic que abre la foto. */
export const UMBRAL_TOQUE = 10;

export const estadoInicial = (total = 0) => ({
  indice: 0,
  total: Math.max(0, total),
  arrastre: 0,
  arrastrando: false,
});

/** Índice saneado: el mazo es circular, pasar la última vuelve a la primera. */
export function normalizar(indice, total) {
  if (total <= 0) return 0;
  return ((indice % total) + total) % total;
}

/** Empieza el gesto. */
export function iniciarArrastre(estado) {
  return { ...estado, arrastrando: true, arrastre: 0 };
}

/** Movimiento del dedo: `dx` es el recorrido desde donde se apoyó. */
export function mover(estado, dx) {
  if (!estado.arrastrando) return estado;
  return { ...estado, arrastre: dx };
}

/**
 * Suelta el dedo. Devuelve el estado nuevo: si el arrastre pasó el umbral, la
 * carta cambia; si no, vuelve a su lugar. `ancho` es el de la carta, para que
 * el umbral sea proporcional y no un número fijo que a 320 px pide casi el
 * doble de gesto que a 390.
 */
export function soltar(estado, ancho) {
  const base = { ...estado, arrastrando: false, arrastre: 0 };
  if (estado.total <= 1 || !ancho) return base;
  const minimo = ancho * UMBRAL_PASE;
  if (Math.abs(estado.arrastre) < minimo) return base;
  // Arrastrar a la izquierda trae la siguiente, como pasar una hoja.
  const paso = estado.arrastre < 0 ? 1 : -1;
  return { ...base, indice: normalizar(estado.indice + paso, estado.total) };
}

/** Ir a una carta puntual (teclado, o un toque en una de las de atrás). */
export function ir(estado, indice) {
  return { ...estado, indice: normalizar(indice, estado.total), arrastre: 0 };
}

/** ¿El gesto fue un arrastre y no un toque? Decide si se traga el clic. */
export function fueArrastre(arrastre) {
  return Math.abs(arrastre) >= UMBRAL_TOQUE;
}

/**
 * Qué se dibuja: la carta del frente y las de atrás, cada una con su
 * desplazamiento, su giro y su profundidad. La del frente lleva además el
 * arrastre en curso, para que siga al dedo.
 */
export function capas(estado) {
  const { indice, total, arrastre } = estado;
  if (total <= 0) return [];
  const cuantas = Math.min(CARTAS_DETRAS, Math.max(0, total - 1));
  const salida = [];
  // Se pintan de atrás hacia adelante para que el orden del DOM sea el orden
  // visual: sin z-index peleado, y el frente es el último, que es el que
  // recibe el gesto.
  for (let capa = cuantas; capa >= 1; capa--) {
    salida.push({
      indice: normalizar(indice + capa, total),
      capa,
      x: DESPLAZAMIENTO * capa,
      giro: GIRO * capa,
      frente: false,
    });
  }
  salida.push({ indice: normalizar(indice, total), capa: 0, x: arrastre, giro: 0, frente: true });
  return salida;
}

/** «2 / 6» para el pie del mazo. */
export function etiquetaIndice(estado) {
  return estado.total ? `${normalizar(estado.indice, estado.total) + 1} / ${estado.total}` : "";
}

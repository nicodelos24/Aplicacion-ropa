// cartas.js — el mazo de cartas de Ropa v2 y su gesto (boceto 3785cf4).
// Un mazo: la carta del frente completa, la siguiente asomando a la derecha y la
// anterior a la izquierda (t_b9d71566), con principio y fin. Se
// pasa arrastrando con el dedo, como un mazo de verdad. Lo usan la vista
// «Cartas» del inventario y el abanico de productos del detalle de pedido
// (t_73cea6af: «en todas las secciones donde haya tarjetas superpuestas, que
// se pueda deslizar dejando el dedo pulsado»).
//
// La decisión (qué carta está al frente, cuánto se arrastró, si el gesto
// alcanza para pasar, cómo vuelve) vive acá y es pura: se prueba sin
// navegador. El cableado de punteros es ui/arrastre.js y el pintado, de cada
// pantalla.

/** Cuántas cartas se dibujan a cada lado del frente (t_b9d71566). Las de ±1
 *  asoman: la siguiente a la derecha y la ANTERIOR a la izquierda, para que se
 *  vea lo que ya pasó. Las de ±2 esperan invisibles detrás de esas, así el
 *  gesto las trae sin que aparezcan de golpe. Cuánto asoma cada una lo decide
 *  el CSS (cartas.css), porque depende del ancho de la pantalla. */
export const VENTANA = 2;

/** Fracción del ancho que hay que arrastrar para que pase la carta. Menos que
 *  esto se considera un titubeo y la carta vuelve a su lugar. */
export const UMBRAL_PASE = 0.28;

/** Arrastre, en px, a partir del cual el gesto es un pase y no un toque: por
 *  debajo se deja pasar el clic que abre la foto. */
export const UMBRAL_TOQUE = 10;

/** Velocidad al soltar (px/ms) que cuenta como «tirar» la carta: un
 *  deslizamiento rápido pasa aunque no llegue al umbral, como en el teléfono. */
export const VELOCIDAD_PASE = 0.5;

/** Inclinación máxima de la carta al arrastrarla, en grados («levemente»). */
export const INCLINACION_MAX = 8;

/** Ancho de carta de referencia cuando no se conoce el real (el del boceto). */
const ANCHO_CARTA = 242;

export const estadoInicial = (total = 0) => ({
  indice: 0,
  total: Math.max(0, total),
  arrastre: 0,
  arrastrando: false,
  paso: 0,
});

/** Índice saneado de forma circular (sólo para cuentas; el mazo NO es circular). */
export function normalizar(indice, total) {
  if (total <= 0) return 0;
  return ((indice % total) + total) % total;
}

const acotar = (indice, total) => Math.min(Math.max(0, total - 1), Math.max(0, indice));

/** ¿Hay carta para ese lado? `paso` 1 es la siguiente, -1 la anterior. El
 *  mazo tiene principio y fin: Nico pidió que en la primera y en la última se
 *  note que no hay más, en vez de dar la vuelta. */
export function puedeIr(estado, paso) {
  const destino = estado.indice + paso;
  return estado.total > 1 && destino >= 0 && destino < estado.total;
}

/**
 * Resistencia elástica: hacia un lado sin cartas, la carta cede cada vez
 * menos cuanto más se tira, y nunca llega a parecer un pase. Es la curva de
 * «goma» de los sistemas de los teléfonos.
 */
export function elastico(dx, ancho = ANCHO_CARTA) {
  if (!dx) return 0;
  const tope = ancho * 0.2;
  return Math.sign(dx) * tope * (1 - 1 / ((Math.abs(dx) * 0.55) / tope + 1));
}

/** Empieza el gesto. */
export function iniciarArrastre(estado) {
  return { ...estado, arrastrando: true, arrastre: 0, paso: 0 };
}

/** Movimiento del dedo: `dx` es el recorrido desde donde se apoyó. Arrastrar a
 *  la izquierda trae la siguiente; si no hay, cede con resistencia. */
export function mover(estado, dx, ancho = ANCHO_CARTA) {
  if (!estado.arrastrando) return estado;
  const paso = dx < 0 ? 1 : -1;
  return { ...estado, arrastre: puedeIr(estado, paso) ? dx : elastico(dx, ancho) };
}

/**
 * Suelta el dedo. Devuelve el estado nuevo y, en `paso`, para qué lado se pasó
 * (0 si la carta vuelve a su lugar). Pasa si el arrastre llegó al umbral
 * (proporcional al ancho de la carta: un número fijo pediría a 320 px casi el
 * doble de gesto que a 390) o si se la tiró rápido para ese mismo lado.
 * `velocidad` en px/ms, negativa hacia la izquierda.
 */
export function soltar(estado, ancho, velocidad = 0) {
  const base = { ...estado, arrastrando: false, arrastre: 0, paso: 0 };
  if (estado.total <= 1 || !ancho) return base;
  const dx = estado.arrastre;
  const paso = dx < 0 ? 1 : -1;
  const lejos = Math.abs(dx) >= ancho * UMBRAL_PASE;
  const tirada = Math.abs(dx) >= UMBRAL_TOQUE * 2 && Math.abs(velocidad) >= VELOCIDAD_PASE
    && Math.sign(velocidad) === Math.sign(dx);
  if (!(lejos || tirada) || !puedeIr(estado, paso)) return base;
  return { ...base, indice: estado.indice + paso, paso };
}

/** Ir a una carta puntual (teclado, o un toque en una de las de atrás). */
export function ir(estado, indice) {
  return { ...estado, indice: acotar(indice, estado.total), arrastre: 0, paso: 0 };
}

/** ¿El gesto fue un arrastre y no un toque? Decide si se traga el clic. */
export function fueArrastre(arrastre) {
  return Math.abs(arrastre) >= UMBRAL_TOQUE;
}

/** Inclinación de la carta mientras se arrastra, en grados, con tope. */
export function inclinacion(dx, ancho = ANCHO_CARTA) {
  if (!dx || !ancho) return 0;
  return Math.max(-INCLINACION_MAX, Math.min(INCLINACION_MAX, (dx / ancho) * 14));
}

/** Cuánto del pase lleva el gesto, de 0 a 1 (1 = llegó al umbral). */
export function avancePase(dx, ancho = ANCHO_CARTA) {
  if (!ancho) return 0;
  return Math.min(1, Math.abs(dx) / (ancho * UMBRAL_PASE));
}

/** La carta de atrás (la siguiente) se acerca a medida que arrastrás hacia
 *  la izquierda: llega a su lugar justo en el umbral. */
export function avanceDetras(dx, ancho = ANCHO_CARTA) {
  return dx < 0 ? avancePase(dx, ancho) : 0;
}

/** Lo mismo para la anterior, arrastrando hacia la derecha. */
export function avanceAnterior(dx, ancho = ANCHO_CARTA) {
  return dx > 0 ? avancePase(dx, ancho) : 0;
}

/* ---- resorte: la vuelta sola, con física ----
   Un resorte amortiguado (rigidez y fricción) llevado cuadro a cuadro: la
   carta vuelve con la velocidad que tenía el dedo, pasa apenas de su lugar y
   se asienta en unos 0,4 s. Período ~285 ms, amortiguación 0,6: rebota ~9 %. */
const RIGIDEZ = 0.000484;   // ω² (ω = 0,022 rad/ms)
const FRICCION = 0.0264;    // 2·ζ·ω con ζ = 0,6

/** Un paso del resorte hacia 0. `s` = { x, v } (px, px/ms); `dt` en ms. Se
 *  parte en pasos de 16 ms como máximo: un cuadro largo no lo dispara. */
export function pasoResorte(s, dt) {
  let { x, v } = s;
  let resta = Math.max(0, dt);
  while (resta > 0) {
    const h = Math.min(16, resta);
    v += (-RIGIDEZ * x - FRICCION * v) * h;
    x += v * h;
    resta -= h;
  }
  return { x, v };
}

/** ¿Ya volvió? Menos de medio píxel y casi quieta. */
export function enReposo(s) {
  return Math.abs(s.x) < 0.5 && Math.abs(s.v) < 0.02;
}

/**
 * Qué se dibuja: la carta del frente y, a cada lado, hasta VENTANA cartas.
 * `pos` es la distancia al frente (negativa = ya pasaron, a la izquierda). En
 * la primera no hay nada a la izquierda y en la última nada a la derecha: el
 * mazo tiene principio y fin, y se ve.
 */
export function capas(estado) {
  const { indice, total } = estado;
  if (total <= 0) return [];
  const frente = acotar(indice, total);
  const salida = [];
  for (let pos = -VENTANA; pos <= VENTANA; pos++) {
    const i = frente + pos;
    if (i >= 0 && i < total) salida.push({ indice: i, pos, frente: pos === 0 });
  }
  return salida;
}

/** ¿Es la última carta? Ahí el mazo muestra el final y ofrece volver al
 *  inicio. Con una sola prenda no hay recorrido, así que tampoco final. */
export function esFinal(estado) {
  return estado.total > 1 && acotar(estado.indice, estado.total) === estado.total - 1;
}

/** «2 / 6» para el pie del mazo. */
export function etiquetaIndice(estado) {
  return estado.total ? `${acotar(estado.indice, estado.total) + 1} / ${estado.total}` : "";
}


/** «3 de 6»: el nombre accesible del contador («3 / 6» se leería «3 barra 6»). */
export function etiquetaAccesible(estado) {
  return estado.total ? `${acotar(estado.indice, estado.total) + 1} de ${estado.total}` : "";
}

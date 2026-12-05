// cabecera-scroll.js — lógica pura de la cabecera que se compacta (Ropa v2).
// Sin DOM: decide en qué variante está la cabecera. El cableado (scroll, toque
// de la lupa, rAF) vive en src/main.js, igual que con nav-scroll.js.
//
// Tres estados, los del boceto aprobado:
//   "full"  cabecera completa de 218 px (marca + cifras grandes + buscador)
//   "a"     compacta de 76 px: marca, las dos cifras en tarjetitas y la lupa
//   "b"     80 px: título con las cifras en una línea y la píldora de búsqueda
//
// Por qué un módulo aparte y no un par de `if` en el cableado: el enredo de
// esto no es pintar, es decidir. Bajar compacta, subir restaura, pero la lupa
// manda sobre el scroll y el regreso arriba tiene que ganarle a todo. Separado
// se prueba sin navegador y sin fingir eventos de scroll.

/** Scroll a partir del cual la cabecera se compacta (el boceto dice ~40 px). */
export const UMBRAL_COMPACTA = 40;

/** Volver a la cabecera completa pide estar bien arriba, no apenas por debajo
 *  del umbral: con un solo límite, un dedo quieto en el borde hace parpadear la
 *  cabecera entre 218 y 76 px. 12 px de histéresis alcanzan para que no tiemble. */
export const UMBRAL_RESTAURA = 12;

export const estadoInicial = () => ({
  variante: "full",
  /** La búsqueda la pidió el usuario: sobrevive al scroll hasta que la cierre
   *  o hasta volver arriba del todo. Sin esto, seguir scrolleando con el
   *  buscador abierto lo cerraría sin que nadie lo pida. */
  buscando: false,
  y: 0,
});

/** Variante que corresponde a una posición y un pedido de búsqueda. */
function resolver({ y, buscando }) {
  if (y <= UMBRAL_RESTAURA) return "full";
  return buscando ? "b" : "a";
}

/**
 * Nueva posición de scroll. Volver arriba del todo cierra la búsqueda: la
 * cabecera completa ya tiene su propio buscador, dejar `buscando` puesto haría
 * que el próximo scroll saltara directo a B sin que nadie toque la lupa.
 */
export function medirScroll(estado, y) {
  const posicion = Math.max(0, y);
  const buscando = posicion <= UMBRAL_RESTAURA ? false : estado.buscando;
  // Zona muerta: por encima del umbral de restauración pero por debajo del de
  // compactación no se cambia de variante. Es lo que evita el parpadeo cuando
  // el dedo queda quieto justo en el borde.
  const enZonaMuerta = posicion > UMBRAL_RESTAURA && posicion < UMBRAL_COMPACTA;
  if (enZonaMuerta) return { ...estado, y: posicion, buscando };
  return { ...estado, y: posicion, buscando, variante: resolver({ y: posicion, buscando }) };
}

/** Toque de la lupa estando compacta: abre la píldora de búsqueda (A → B). */
export function abrirBusqueda(estado) {
  if (estado.variante === "full") return estado;
  return { ...estado, buscando: true, variante: "b" };
}

/** Cerrar la búsqueda compacta vuelve a A, nunca a la cabecera completa: el
 *  dedo sigue donde estaba y restaurar 218 px saltaría el contenido. */
export function cerrarBusqueda(estado) {
  if (estado.variante !== "b") return estado;
  return { ...estado, buscando: false, variante: resolver({ y: estado.y, buscando: false }) };
}

/** La lupa alterna: desde A abre, desde B cierra. Un solo control, como el boceto. */
export function alternarBusqueda(estado) {
  return estado.variante === "b" ? cerrarBusqueda(estado) : abrirBusqueda(estado);
}

/** Cambio de pantalla: la cabecera arranca entera y sin búsqueda pedida. */
export function reiniciar() {
  return estadoInicial();
}

/** Alto en píxeles de cada variante, los del boceto medidos sobre la app viva.
 *  Sirve para reservar el espacio sin leer el DOM y para que las pruebas
 *  comparen contra el número aprobado y no contra lo que devuelva el navegador. */
export const ALTO = { full: 218, a: 76, b: 80 };

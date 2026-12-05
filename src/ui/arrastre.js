// arrastre.js — el gesto de deslizar un mazo con el dedo (o con el ratón).
// Lo comparten la vista «Cartas» del inventario y el abanico de productos del
// detalle de pedido: mismo gesto, misma física, cada pantalla pinta lo suyo.
// Las cuentas (umbral, resistencia, resorte) son puras y viven en cartas.js.
//
// Lo que aprendimos y está resuelto acá, una sola vez:
// - Pointer Events: un solo camino para dedo, lápiz y ratón.
// - El puntero se captura recién cuando el gesto es claramente horizontal.
//   Antes, un toque sigue siendo un toque (el clic llega a la carta) y un
//   gesto vertical sigue scrolleando la página o la hoja.
// - Durante el arrastre no se repinta nada: sólo cambian variables CSS del
//   nodo que se mueve. Reconstruir el HTML destruía el nodo del gesto y el
//   navegador cortaba con un `pointercancel` al primer píxel.
// - El arrastre nativo de imágenes del navegador se niega (con ratón se
//   quedaba con el puntero).
// - Después de un arrastre se traga el clic: soltar no abre la foto.
import {
  UMBRAL_TOQUE, enReposo, iniciarArrastre, mover, pasoResorte, soltar,
} from "./cartas.js";

/** ¿La persona pidió menos movimiento? (prefers-reduced-motion) */
export const movimientoReducido = () => typeof window !== "undefined" && !!window.matchMedia
  && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Lleva `desde` a 0 con el resorte de cartas.js, cuadro a cuadro, llamando a
 * `pintar(x)` en cada uno y a `listo()` al final. Con prefers-reduced-motion,
 * va directo. Devuelve una función que la corta (si el dedo vuelve a apoyar).
 */
export function animarResorte(desde, velocidad, pintar, listo = () => {}) {
  if (movimientoReducido() || typeof requestAnimationFrame !== "function") { pintar(0); listo(); return () => {}; }
  let s = { x: desde, v: velocidad || 0 }, antes = null, cuadro = 0, vivo = true;
  const paso = ahora => {
    if (!vivo) return;
    const dt = antes == null ? 16 : Math.min(64, ahora - antes);
    antes = ahora;
    s = pasoResorte(s, dt);
    if (enReposo(s)) { pintar(0); vivo = false; listo(); return; }
    pintar(s.x);
    cuadro = requestAnimationFrame(paso);
  };
  cuadro = requestAnimationFrame(paso);
  return () => { vivo = false; cancelAnimationFrame(cuadro); };
}

/**
 * Cablea el gesto sobre `nodo`. `mazo` aporta:
 *  - `estado()` / `guardar(e)`: el estado puro del mazo (cartas.js).
 *  - `ancho()`: ancho de la carta, para el umbral proporcional.
 *  - `pintar(dx)`: mueve lo que haga falta mientras el dedo arrastra.
 *  - `empezar()` (opcional): justo al confirmarse el arrastre horizontal.
 *  - `pasar(paso, dx, v)`: se soltó pasando la carta (paso ±1); el estado ya
 *    tiene el índice nuevo.
 *  - `volver(dx, v)`: se soltó sin pasar; la carta tiene que volver sola.
 *  - `interrumpir()` (opcional): el dedo apoyó mientras algo se animaba.
 */
export function cablearArrastre(nodo, mazo) {
  let id = null, x0 = 0, y0 = 0, eje = null, muestras = [];

  const velocidad = () => {
    const a = muestras[0], b = muestras.at(-1);
    return a && b && b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0;
  };

  nodo.addEventListener("pointerdown", e => {
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (mazo.estado().total <= 1) return;
    mazo.interrumpir?.();
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; eje = null;
    muestras = [{ x: e.clientX, t: e.timeStamp }];
  });

  nodo.addEventListener("pointermove", e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!eje) {
      if (Math.abs(dx) < UMBRAL_TOQUE && Math.abs(dy) < UMBRAL_TOQUE) return;
      eje = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (eje === "y") { id = null; return; } // es scroll: no es nuestro
      try { nodo.setPointerCapture(id); } catch { /* ya no está */ }
      mazo.guardar(iniciarArrastre(mazo.estado()));
      mazo.empezar?.();
    }
    muestras.push({ x: e.clientX, t: e.timeStamp });
    while (muestras.length > 2 && e.timeStamp - muestras[0].t > 90) muestras.shift();
    const e2 = mover(mazo.estado(), dx, mazo.ancho());
    mazo.guardar(e2);
    mazo.pintar(e2.arrastre);
    if (e.cancelable) e.preventDefault();
  });

  const terminar = e => {
    if (e.pointerId !== id) return;
    id = null;
    if (eje !== "x") return;
    const antes = mazo.estado();
    const v = e.type === "pointercancel" ? 0 : velocidad();
    const despues = soltar(antes, mazo.ancho(), v);
    mazo.guardar(despues);
    /* El gesto ya era horizontal (pasó los 10 px del dedo): es un arrastre
       aunque en un extremo la resistencia lo haya dejado más corto. */
    nodo.dataset.tragarClic = String(Date.now());
    if (despues.paso) mazo.pasar(despues.paso, antes.arrastre, v);
    else mazo.volver(antes.arrastre, v);
  };
  nodo.addEventListener("pointerup", terminar);
  nodo.addEventListener("pointercancel", terminar);

  /* Soltar después de arrastrar no es un toque: el clic se corta acá, en
     captura, antes de que llegue a la carta (no abre la foto ni la elige). */
  nodo.addEventListener("click", e => {
    const marca = Number(nodo.dataset.tragarClic || 0);
    if (!marca) return;
    delete nodo.dataset.tragarClic;
    /* Vence enseguida: si ese clic nunca llegó, no se come el próximo toque. */
    if (Date.now() - marca > 500) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  /* Cinturón además del CSS: si el navegador igual intenta arrastrar la foto,
     se le niega y el gesto sigue siendo del mazo. */
  nodo.addEventListener("dragstart", e => e.preventDefault());
}

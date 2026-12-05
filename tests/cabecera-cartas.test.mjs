// tests/cabecera-cartas.test.mjs — decisiones puras de la cabecera (el título
// que se va al bajar) y del mazo de la vista Cartas.
// Sin navegador: acá se prueba que las reglas sean las del boceto aprobado.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ALTO_TITULO, UMBRAL_MUESTRA, UMBRAL_OCULTA, tituloOculto,
} from "../src/ui/titulo-scroll.js";

import {
  CARTAS_DETRAS, DESPLAZAMIENTO, GIRO, UMBRAL_PASE, UMBRAL_TOQUE,
  capas, estadoInicial as mazoInicial, etiquetaIndice, fueArrastre, ir,
  iniciarArrastre, mover, normalizar, soltar,
} from "../src/ui/cartas.js";

/* ==================== título que se va al bajar ==================== */
/* Reemplaza a la cabecera que se compactaba: ahora sólo se va el título. */

test("arriba el título está; pasado el umbral se va", () => {
  assert.equal(tituloOculto(false, 0), false);
  assert.equal(tituloOculto(false, UMBRAL_OCULTA), false, "en el umbral justo todavía no");
  assert.equal(tituloOculto(false, UMBRAL_OCULTA + 1), true);
});

test("vuelve recién cerca de arriba: no parpadea con el dedo quieto", () => {
  const medio = Math.round((UMBRAL_MUESTRA + UMBRAL_OCULTA) / 2);
  assert.equal(tituloOculto(true, medio), true, "ido, un rebote a mitad de camino no lo trae");
  assert.equal(tituloOculto(false, medio), false, "y presente, tampoco lo saca");
  assert.equal(tituloOculto(true, UMBRAL_MUESTRA), false, "arriba del todo vuelve");
});

test("en una página que casi no scrollea el título se queda", () => {
  // Al irse, la página se acorta ALTO_TITULO px: sin esta guarda el scroll se
  // devolvería a 0, el título volvería y así sin fin.
  assert.equal(tituloOculto(false, 60, UMBRAL_OCULTA + ALTO_TITULO - 1), false);
  assert.equal(tituloOculto(false, 60, UMBRAL_OCULTA + ALTO_TITULO), true);
});

test("un scroll negativo (rebote de iOS) cuenta como arriba", () => {
  assert.equal(tituloOculto(true, -30), false);
});

/* ==================== mazo de cartas ==================== */

test("el índice es circular: pasar la última vuelve a la primera", () => {
  assert.equal(normalizar(6, 6), 0);
  assert.equal(normalizar(-1, 6), 5);
  assert.equal(normalizar(0, 0), 0, "sin cartas no se divide por cero");
});

test("arrastrar a la izquierda trae la siguiente", () => {
  let e = mazoInicial(6);
  e = mover(iniciarArrastre(e), -200);
  e = soltar(e, 242);
  assert.equal(e.indice, 1);
  assert.equal(e.arrastre, 0);
  assert.equal(e.arrastrando, false);
});

test("arrastrar a la derecha trae la anterior", () => {
  let e = ir(mazoInicial(6), 2);
  e = soltar(mover(iniciarArrastre(e), 200), 242);
  assert.equal(e.indice, 1);
});

test("un arrastre corto no pasa la carta: vuelve a su lugar", () => {
  const ancho = 242;
  let e = mazoInicial(6);
  e = mover(iniciarArrastre(e), -(ancho * UMBRAL_PASE) + 1);
  e = soltar(e, ancho);
  assert.equal(e.indice, 0, "un titubeo no cambia de prenda");
  assert.equal(e.arrastre, 0);
});

test("el umbral es proporcional al ancho, no un número fijo", () => {
  // El mismo gesto de 70 px pasa en una carta angosta y no en una ancha.
  const corto = soltar(mover(iniciarArrastre(mazoInicial(6)), -70), 200);
  const largo = soltar(mover(iniciarArrastre(mazoInicial(6)), -70), 600);
  assert.equal(corto.indice, 1);
  assert.equal(largo.indice, 0);
});

test("con una sola prenda el mazo no se mueve", () => {
  const e = soltar(mover(iniciarArrastre(mazoInicial(1)), -500), 242);
  assert.equal(e.indice, 0);
});

test("mover sin haber apoyado el dedo no hace nada", () => {
  const e = mover(mazoInicial(6), -300);
  assert.equal(e.arrastre, 0);
});

test("un toque no se confunde con un arrastre", () => {
  assert.equal(fueArrastre(UMBRAL_TOQUE - 1), false, "deja pasar el clic que abre la foto");
  assert.equal(fueArrastre(UMBRAL_TOQUE), true);
  assert.equal(fueArrastre(-40), true, "da igual para qué lado");
});

test("se dibujan la del frente y las de atrás, en orden de pintado", () => {
  const c = capas(mazoInicial(6));
  assert.equal(c.length, CARTAS_DETRAS + 1);
  assert.equal(c.at(-1).frente, true, "la del frente va última: recibe el gesto");
  assert.equal(c.at(-1).indice, 0);
  // De atrás hacia adelante: la capa más lejana primero.
  assert.deepEqual(c.map(x => x.capa), [3, 2, 1, 0]);
});

test("las de atrás asoman con el desplazamiento y el giro pedidos", () => {
  const [lejana, , cerca] = capas(mazoInicial(6));
  assert.equal(cerca.x, DESPLAZAMIENTO, "la de atrás asoma 18 px, no los 11 del boceto");
  assert.equal(cerca.giro, GIRO);
  assert.equal(lejana.x, DESPLAZAMIENTO * 3);
  assert.ok(DESPLAZAMIENTO >= 16 && DESPLAZAMIENTO <= 20, "dentro del rango que pidió Nico");
});

test("con pocas prendas no se inventan cartas detrás", () => {
  assert.equal(capas(mazoInicial(2)).length, 2);
  assert.equal(capas(mazoInicial(1)).length, 1);
  assert.deepEqual(capas(mazoInicial(0)), []);
});

test("la del frente sigue al dedo mientras se arrastra", () => {
  const e = mover(iniciarArrastre(mazoInicial(6)), -60);
  assert.equal(capas(e).at(-1).x, -60);
});

test("el pie dice en qué carta estás", () => {
  assert.equal(etiquetaIndice(mazoInicial(6)), "1 / 6");
  assert.equal(etiquetaIndice(ir(mazoInicial(6), 1)), "2 / 6");
  assert.equal(etiquetaIndice(mazoInicial(0)), "");
});

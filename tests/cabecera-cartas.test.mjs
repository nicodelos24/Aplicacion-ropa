// tests/cabecera-cartas.test.mjs — decisiones puras de la cabecera (lo que
// queda al bajar) y del mazo de la vista Cartas.
// Sin navegador: acá se prueba que las reglas sean las del boceto aprobado.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  LUGAR_TEMA, TRAMO_FINAL, avance, sobranteAbajo, subida, temaDetras,
} from "../src/ui/cabecera-pegada.js";

import {
  CARTAS_DETRAS, DESPLAZAMIENTO, GIRO, UMBRAL_PASE, UMBRAL_TOQUE,
  capas, estadoInicial as mazoInicial, etiquetaIndice, fueArrastre, ir,
  iniciarArrastre, mover, normalizar, soltar,
} from "../src/ui/cartas.js";

/* ==================== cabecera que se pega al bajar ==================== */
/* Al bajar quedan sólo el buscador y el tema. La cabecera no cambia de alto:
   sube con el dedo hasta dejar el buscador arriba (t_2ab2363e). */

// Medidas reales a 390 px en Inventario: buscador a 159 dentro de la cabecera,
// 48 de alto; botón de tema con el centro a 40.
const INVENTARIO = { hayBuscador: true, topBuscador: 159, altoBuscador: 48, centroTema: 40 };

test("sube justo lo necesario para dejar el buscador alineado con el botón de tema", () => {
  const sube = subida(INVENTARIO);
  assert.equal(sube, 143);
  // pegado, el centro del buscador queda a la altura del centro del botón
  assert.equal(INVENTARIO.topBuscador - sube + INVENTARIO.altoBuscador / 2, INVENTARIO.centroTema);
});

test("sin buscador la cabecera no sube: se queda entera", () => {
  assert.equal(subida({ ...INVENTARIO, hayBuscador: false }), 0);
  assert.equal(sobranteAbajo({ hayBuscador: false, altoCabecera: 158, finBuscador: 0, rellenoAbajo: 10 }), 0);
});

test("lo que hay debajo del buscador (chips de Pedidos) se recorta; sin chips, nada", () => {
  // Pedidos a 390: cabecera 276, buscador termina en 207, relleno de abajo 10
  assert.equal(sobranteAbajo({ hayBuscador: true, altoCabecera: 276, finBuscador: 207, rellenoAbajo: 10 }), 59);
  // Inventario: el buscador es lo último
  assert.equal(sobranteAbajo({ hayBuscador: true, altoCabecera: 218, finBuscador: 208, rellenoAbajo: 10 }), 0);
});

test("el buscador se angosta y los chips se van sólo en el tramo final, y de a poco", () => {
  const sube = subida(INVENTARIO);
  assert.equal(avance(0, sube), 0, "arriba, nada");
  assert.equal(avance(sube - TRAMO_FINAL, sube), 0, "hasta el tramo final, nada");
  assert.equal(avance(sube - TRAMO_FINAL / 2, sube), 0.5, "a mitad del tramo, a mitad");
  assert.equal(avance(sube, sube), 1, "pegado, completo");
  assert.equal(avance(sube + 500, sube), 1, "más abajo sigue completo");
  // continuo: ningún píxel de scroll provoca un salto mayor que un píxel de tramo
  for (let y = 0; y < sube + 20; y++) {
    assert.ok(avance(y + 1, sube) - avance(y, sube) <= 1 / TRAMO_FINAL + 1e-9, `salto en y=${y}`);
  }
});

test("con prefers-reduced-motion no hay intermedios", () => {
  const sube = subida(INVENTARIO);
  assert.equal(avance(sube - 1, sube, true), 0);
  assert.equal(avance(sube, sube, true), 1);
});

test("rebote de iOS (scroll negativo) cuenta como arriba", () => {
  assert.equal(avance(-40, subida(INVENTARIO)), 0);
});

test("el lugar que se le deja al botón alcanza para el botón de 42 px", () => {
  assert.ok(LUGAR_TEMA >= 42 + 8);
});

test("si un rótulo de las cifras pasaría debajo del botón, las cifras van por encima", () => {
  // Medidas reales (t_543f40e9): botón de tema en x 262..304 a 320, 332..374 a 390.
  const tema320 = { left: 262, right: 304 }, tema390 = { left: 332, right: 374 };
  // Pedidos a 320: «Pedidos» termina en 269, 7 px adentro del botón
  assert.equal(temaDetras([{ left: 29, right: 77 }, { left: 128, right: 183 }, { left: 226, right: 269 }], tema320), true);
  // Pedidos a 390: termina en 316, 16 px antes: se queda como estaba
  assert.equal(temaDetras([{ left: 29, right: 77 }, { left: 151, right: 206 }, { left: 273, right: 316 }], tema390), false);
  // Inventario a 320: la segunda tarjeta termina su texto en 231
  assert.equal(temaDetras([{ left: 29, right: 60 }, { left: 177, right: 231 }], tema320), false);
  // sin cifras (Inicio, Ajustes), nada
  assert.equal(temaDetras([], tema320), false);
  // el aire cuenta: a 2 px del botón ya se considera debajo
  assert.equal(temaDetras([{ left: 200, right: 260 }], tema320), true);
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
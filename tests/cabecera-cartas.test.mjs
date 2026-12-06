// tests/cabecera-cartas.test.mjs — decisiones puras de la cabecera (lo que
// queda al bajar) y del mazo de la vista Cartas.
// Sin navegador: acá se prueba que las reglas sean las del boceto aprobado.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  LUGAR_TEMA, TRAMO_FINAL, avance, huecoTema, subida, subidaConFila, temaDetras, topFila,
} from "../src/ui/cabecera-pegada.js";

import {
  VENTANA, UMBRAL_PASE, UMBRAL_TOQUE,
  INCLINACION_MAX, VELOCIDAD_PASE, avanceAnterior, avanceDetras, capas, elastico, enReposo, esFinal,
  estadoInicial as mazoInicial, etiquetaAccesible, etiquetaIndice, fueArrastre, inclinacion, ir,
  iniciarArrastre, mover, normalizar, pasoResorte, puedeIr, soltar,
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
});

/* Agenda (t_73cea6af): sin buscador, lo que queda es el switch Calendario |
   Semanas, que vive en #main. La cabecera sube hasta dejar sólo una franja del
   alto del switch, centrada con el botón de tema, y el switch se pega ahí. */
// Medidas reales a 390 y 320: cabecera de 158, switch de 47, relleno 10 + filete 1.
const AGENDA = { altoCabecera: 158, centroTema: 40, altoFila: 47, debajo: 11 };

test("Agenda: la cabecera sube hasta dejar una franja del alto del switch, alineada con el tema", () => {
  const sube = subidaConFila(AGENDA);
  assert.equal(sube, 83);
  const franja = AGENDA.altoCabecera - sube;
  // la franja que queda contiene al switch pegado y al botón de tema (19..61)
  const top = topFila(AGENDA.centroTema, AGENDA.altoFila);
  assert.equal(top, 17);
  assert.ok(top + AGENDA.altoFila + AGENDA.debajo <= franja, "el switch entra en la franja");
  assert.ok(franja - 10 >= 19 + 42, "el botón de tema (sticky dentro de la cabecera) entra en la franja");
  // pegado, el centro del switch queda a la altura del centro del botón
  assert.equal(Math.abs(top + AGENDA.altoFila / 2 - AGENDA.centroTema) <= 0.5, true);
});

test("Agenda: si la cabecera ya es más baja que la franja, no sube", () => {
  assert.equal(subidaConFila({ ...AGENDA, altoCabecera: 60 }), 0);
});

test("el switch deja lugar al botón de tema sólo si lo pisaría", () => {
  // 320: switch hasta 304, botón desde 262 → 52 (botón + 10 de aire, como el buscador)
  assert.equal(huecoTema({ right: 304 }, { left: 262 }), 52);
  assert.equal(huecoTema({ right: 374 }, { left: 332 }), 52);
  // escritorio: #main centrado en 560 px, el botón queda lejos a la derecha → nada
  assert.equal(huecoTema({ right: 920 }, { left: 1222 }), 0);
  assert.equal(huecoTema({ right: 304 }, { left: 262 }), LUGAR_TEMA, "mismo lugar que deja el buscador");
});

test("el buscador (o el switch) se angosta sólo en el tramo final, y de a poco", () => {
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

test("normalizar sanea cualquier índice", () => {
  assert.equal(normalizar(6, 6), 0);
  assert.equal(normalizar(-1, 6), 5);
  assert.equal(normalizar(0, 0), 0, "sin cartas no se divide por cero");
});

/* Nico (t_73cea6af): «en el primer/último elemento, resistencia elástica, que
   se note que no hay más». El mazo deja de ser circular. */
test("el mazo tiene principio y fin: de la última no se salta a la primera", () => {
  assert.equal(puedeIr(mazoInicial(6), 1), true);
  assert.equal(puedeIr(mazoInicial(6), -1), false, "antes de la primera no hay nada");
  assert.equal(puedeIr(ir(mazoInicial(6), 5), 1), false, "después de la última tampoco");
  const ultima = soltar(mover(iniciarArrastre(ir(mazoInicial(6), 5)), -500), 242);
  assert.equal(ultima.indice, 5);
  assert.equal(ultima.paso, 0);
  const primera = soltar(mover(iniciarArrastre(mazoInicial(6)), 500), 242);
  assert.equal(primera.indice, 0);
});

test("en los extremos el arrastre cede cada vez menos (resistencia elástica)", () => {
  const ancho = 242;
  const ultima = iniciarArrastre(ir(mazoInicial(6), 5));
  const a = mover(ultima, -40).arrastre, b = mover(ultima, -120).arrastre, c = mover(ultima, -400).arrastre;
  assert.ok(a < 0 && Math.abs(a) < 40, "cede menos que el dedo");
  assert.ok(Math.abs(b) > Math.abs(a) && Math.abs(c) > Math.abs(b), "pero sigue cediendo: se nota el elástico");
  assert.ok(Math.abs(c) < ancho * UMBRAL_PASE, "y nunca llega a parecer un pase");
  assert.equal(elastico(0, ancho), 0);
  // hacia el lado en que sí hay cartas, la carta va pegada al dedo
  assert.equal(mover(ultima, 120).arrastre, 120);
});

test("un deslizamiento rápido pasa aunque sea corto; uno lento no", () => {
  const e = mover(iniciarArrastre(mazoInicial(6)), -40); // menos que el 28 % de 242
  assert.equal(soltar(e, 242, 0).indice, 0, "lento: vuelve");
  assert.equal(soltar(e, 242, -(VELOCIDAD_PASE + 0.1)).indice, 1, "rápido hacia la izquierda: pasa");
  assert.equal(soltar(e, 242, VELOCIDAD_PASE + 0.1).indice, 0, "rápido pero para el otro lado: no pasa");
  const toque = mover(iniciarArrastre(mazoInicial(6)), -6);
  assert.equal(soltar(toque, 242, -3).indice, 0, "un roce de 6 px nunca pasa, por rápido que sea");
});

test("soltar dice para qué lado se pasó", () => {
  assert.equal(soltar(mover(iniciarArrastre(mazoInicial(6)), -200), 242).paso, 1);
  assert.equal(soltar(mover(iniciarArrastre(ir(mazoInicial(6), 3)), 200), 242).paso, -1);
  assert.equal(soltar(mover(iniciarArrastre(mazoInicial(6)), -20), 242).paso, 0);
});

test("la carta se inclina con el arrastre, poco y con tope", () => {
  assert.equal(inclinacion(0, 242), 0);
  assert.ok(inclinacion(-60, 242) < 0 && inclinacion(60, 242) > 0, "hacia el lado del dedo");
  assert.equal(inclinacion(-5000, 242), -INCLINACION_MAX);
  assert.ok(INCLINACION_MAX <= 12, "levemente");
});

test("la de atrás se acerca a medida que avanzás, y llega al umbral", () => {
  assert.equal(avanceDetras(0, 242), 0);
  assert.equal(avanceDetras(-242 * UMBRAL_PASE / 2, 242), 0.5);
  assert.equal(avanceDetras(-242 * UMBRAL_PASE, 242), 1);
  assert.equal(avanceDetras(-900, 242), 1);
});

test("al soltar sin pasar, vuelve sola con resorte: rebota poco y se asienta", () => {
  let s = { x: -60, v: 0 }, t = 0, pasoMax = 0;
  while (!enReposo(s) && t < 2000) { const n = pasoResorte(s, 16); pasoMax = Math.max(pasoMax, n.x); s = n; t += 16; }
  assert.ok(enReposo(s), "se detiene");
  assert.ok(t <= 700, `en menos de 0,7 s (tardó ${t} ms)`);
  assert.ok(pasoMax > 0, "pasa un poco del lugar: se siente el resorte");
  assert.ok(pasoMax < 60 * 0.15, "pero rebota menos del 15 %");
  // con cuadros irregulares (un teléfono cargado) no se dispara
  let r = { x: 120, v: 0 };
  for (let i = 0; i < 40; i++) r = pasoResorte(r, i % 3 ? 16 : 48);
  assert.ok(Math.abs(r.x) < 2);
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

/* t_b9d71566: la carta del frente centrada, la siguiente asomando a la
   derecha y la ANTERIOR asomando a la izquierda («que se vea lo que ya
   pasó»). Se dibuja una ventana de ±2 alrededor del frente: las de ±1 asoman
   y las de ±2 esperan invisibles detrás, para entrar con el gesto. */
test("se dibuja una ventana alrededor del frente: anterior, frente y siguiente", () => {
  const c = capas(ir(mazoInicial(6), 2));
  assert.deepEqual(c.map(x => [x.indice, x.pos]), [[0, -2], [1, -1], [2, 0], [3, 1], [4, 2]]);
  assert.equal(c.filter(x => x.frente).length, 1);
  assert.equal(c.find(x => x.frente).indice, 2);
  assert.equal(VENTANA, 2);
});

test("en la primera no hay nada a la izquierda; en la última, nada a la derecha", () => {
  assert.deepEqual(capas(mazoInicial(6)).map(x => x.pos), [0, 1, 2], "la primera: sin anterior");
  assert.deepEqual(capas(ir(mazoInicial(6), 5)).map(x => x.pos), [-2, -1, 0], "la última: sin siguiente (el mazo se aplana)");
  assert.deepEqual(capas(ir(mazoInicial(6), 1)).map(x => x.pos), [-1, 0, 1, 2]);
});

test("con pocas prendas no se inventan cartas", () => {
  assert.deepEqual(capas(mazoInicial(2)).map(x => x.pos), [0, 1]);
  assert.deepEqual(capas(mazoInicial(1)).map(x => x.pos), [0]);
  assert.deepEqual(capas(mazoInicial(0)), []);
});

test("el final se reconoce sólo en la última, y con una sola prenda no hay final que mostrar", () => {
  assert.equal(esFinal(ir(mazoInicial(6), 5)), true);
  assert.equal(esFinal(ir(mazoInicial(6), 4)), false);
  assert.equal(esFinal(mazoInicial(6)), false);
  assert.equal(esFinal(mazoInicial(1)), false, "una sola: no hay a dónde volver");
  assert.equal(esFinal(mazoInicial(0)), false);
});

test("la siguiente se acerca arrastrando a la izquierda; la anterior, a la derecha", () => {
  assert.equal(avanceDetras(-0.14 * 242, 242).toFixed(2), "0.50");
  assert.equal(avanceDetras(40, 242), 0);
  assert.equal(avanceAnterior(0.14 * 242, 242).toFixed(2), "0.50");
  assert.equal(avanceAnterior(-40, 242), 0);
  assert.equal(avanceAnterior(500, 242), 1, "llega a su lugar en el umbral y ahí se queda");
});

test("el pie dice en qué carta estás", () => {
  assert.equal(etiquetaIndice(mazoInicial(6)), "1 / 6");
  assert.equal(etiquetaIndice(ir(mazoInicial(6), 1)), "2 / 6");
  assert.equal(etiquetaIndice(mazoInicial(0)), "");
});

test("el contador tiene nombre accesible «3 de 6»", () => {
  assert.equal(etiquetaAccesible(ir(mazoInicial(6), 2)), "3 de 6");
  assert.equal(etiquetaAccesible(mazoInicial(1)), "1 de 1");
  assert.equal(etiquetaAccesible(mazoInicial(0)), "");
});
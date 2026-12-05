// tests/cabecera-cartas.test.mjs — decisiones puras de las dos piezas nuevas:
// la cabecera que se compacta al bajar y el mazo de la vista Cartas.
// Sin navegador: acá se prueba que las reglas sean las del boceto aprobado.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ALTO, UMBRAL_COMPACTA, UMBRAL_RESTAURA,
  abrirBusqueda, alternarBusqueda, cerrarBusqueda,
  estadoInicial as cabeceraInicial, medirScroll, reiniciar,
} from "../src/ui/cabecera-scroll.js";

import {
  CARTAS_DETRAS, DESPLAZAMIENTO, GIRO, UMBRAL_PASE, UMBRAL_TOQUE,
  capas, estadoInicial as mazoInicial, etiquetaIndice, fueArrastre, ir,
  iniciarArrastre, mover, normalizar, soltar,
} from "../src/ui/cartas.js";

/* ==================== cabecera ==================== */

test("arranca entera y se compacta recién pasado el umbral", () => {
  let e = cabeceraInicial();
  assert.equal(e.variante, "full");

  e = medirScroll(e, UMBRAL_COMPACTA - 1);
  assert.equal(e.variante, "full", "antes del umbral no se compacta");

  e = medirScroll(e, UMBRAL_COMPACTA + 1);
  assert.equal(e.variante, "a");
});

test("volver arriba restaura la cabecera completa", () => {
  let e = medirScroll(cabeceraInicial(), 300);
  assert.equal(e.variante, "a");
  e = medirScroll(e, 0);
  assert.equal(e.variante, "full");
});

test("la zona muerta evita el parpadeo con el dedo quieto en el borde", () => {
  // Compactada, un rebote a 20 px (entre los dos umbrales) no la restaura.
  let e = medirScroll(cabeceraInicial(), 300);
  const medio = Math.round((UMBRAL_RESTAURA + UMBRAL_COMPACTA) / 2);
  e = medirScroll(e, medio);
  assert.equal(e.variante, "a", "no vuelve a 218 px por un rebote");
  // Y sólo se restaura al llegar bien arriba.
  e = medirScroll(e, UMBRAL_RESTAURA);
  assert.equal(e.variante, "full");
});

test("la lupa abre la búsqueda y se puede volver a A", () => {
  let e = medirScroll(cabeceraInicial(), 300);
  e = abrirBusqueda(e);
  assert.equal(e.variante, "b");
  e = cerrarBusqueda(e);
  assert.equal(e.variante, "a", "cerrar vuelve a A, no a la cabecera entera");
});

test("la lupa alterna con un solo control", () => {
  let e = medirScroll(cabeceraInicial(), 300);
  e = alternarBusqueda(e);
  assert.equal(e.variante, "b");
  e = alternarBusqueda(e);
  assert.equal(e.variante, "a");
});

test("con la cabecera entera la lupa no hace nada: ya tiene su buscador", () => {
  const e = cabeceraInicial();
  assert.equal(abrirBusqueda(e).variante, "full");
});

test("seguir scrolleando con la búsqueda abierta no la cierra", () => {
  let e = abrirBusqueda(medirScroll(cabeceraInicial(), 300));
  e = medirScroll(e, 900);
  assert.equal(e.variante, "b", "lo que pidió el usuario manda sobre el scroll");
});

test("volver arriba del todo sí cierra la búsqueda compacta", () => {
  let e = abrirBusqueda(medirScroll(cabeceraInicial(), 300));
  e = medirScroll(e, 0);
  assert.equal(e.variante, "full");
  assert.equal(e.buscando, false, "si no, el próximo scroll saltaría directo a B");
  // Y efectivamente el próximo scroll da A, no B.
  assert.equal(medirScroll(e, 300).variante, "a");
});

test("cambiar de pantalla devuelve la cabecera entera", () => {
  assert.equal(reiniciar().variante, "full");
});

test("los altos son los tres del boceto aprobado", () => {
  assert.deepEqual(ALTO, { full: 218, a: 76, b: 80 });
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

// tests/hoja-cancelar-tras-error.test.mjs
// La hoja quedaba trabada, inerte y sin salida: sólo se recuperaba recargando.
//
// Camino que lo destapó (QA, 390×844): abrir «Nuevo producto», escribir SOLO el
// precio, tocar «Agregar al inventario» → «Escribí el nombre del producto», y
// desde ahí la app moría.
//
// La causa no era el error de validación: era que podían superponerse DOS
// avisos de confirmación. `inert` frena toques y teclado, pero NO el botón
// atrás del teléfono. Con el aviso «¿Salir sin guardar?» en pantalla, el atrás
// disparaba un segundo confirmar() sobre el mismo #confirmar, que pisaba los
// `onclick` del primero —que así no se resolvía nunca— y su copia del `inert`
// del fondo. Resultado: la hoja visible, inerte, sin nada que responda.
//
// Las pruebas van por ese camino completo, no por el síntoma.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";
import * as store from "../src/estado/store.js";
import { vista } from "../src/estado/vista.js";

const RAIZ = process.cwd();
const HTML = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
const errores = [];

const vc = new VirtualConsole();
vc.on("jsdomError", (e) => errores.push("jsdom: " + e.message));
vc.on("error", (...a) => errores.push(a.map(String).join(" ")));

const dom = new JSDOM(HTML.replace(/<script[\s\S]*?<\/script>/g, ""), {
  url: "http://localhost/?demo=1",
  runScripts: "outside-only",
  pretendToBeVisual: true,
  virtualConsole: vc,
});
const w = dom.window;
const d = w.document;

for (const k of [
  "document", "navigator", "location", "history", "localStorage", "sessionStorage",
  "HTMLElement", "Element", "Node", "Event", "CustomEvent", "KeyboardEvent", "MouseEvent",
  "PopStateEvent", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame",
  "Blob", "File", "FileReader", "URL", "FormData", "DOMParser",
]) {
  Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true });
}
Object.defineProperty(globalThis, "window", { value: w, configurable: true, writable: true });

const sinMovimiento = () => ({
  matches: false, addEventListener() {}, removeEventListener() {},
  addListener() {}, removeListener() {}, onchange: null, dispatchEvent() { return false; },
});
w.matchMedia = globalThis.matchMedia = sinMovimiento;
/* jsdom no implementa `inert`; se declara para poder leerlo y escribirlo. */
w.HTMLElement.prototype.inert = false;
w.scrollTo = () => {};
w.URL.createObjectURL = () => "blob:test";
w.fetch = globalThis.fetch = () => Promise.reject(new Error("sin red en test"));

const fetchOriginal = globalThis.fetch;
await import(pathToFileURL(path.join(RAIZ, "src/main.js")).href);
globalThis.fetch = fetchOriginal;

const qs = (s) => d.querySelector(s);
const qsa = (s) => [...d.querySelectorAll(s)];
const esperar = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const tecla = (key) => d.dispatchEvent(
  new w.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

function click(sel) {
  const el = typeof sel === "string" ? qs(sel) : sel;
  assert.ok(el, "falta el elemento " + sel);
  el.click();
  return el;
}

const fondo = () => qsa(".topbar, #main, #nav, #fab, #aviso-disco");
const retrato = () => JSON.stringify({
  hoja: qs("#hoja").className, hojaInert: qs("#hoja").inert,
  aviso: qs("#confirmar").classList.contains("abierta"),
  fondo: fondo().map((n) => [n.id || n.className, n.inert]),
});
const hojaAbierta = () => qs("#hoja").classList.contains("abierta");
const avisoAbierto = () => qs("#confirmar").classList.contains("abierta");

/** El botón atrás del teléfono: llega aunque todo lo demás esté inerte. */
const atrasDelTelefono = () =>
  w.dispatchEvent(new w.PopStateEvent("popstate", { state: w.history.state }));

async function reiniciar() {
  if (qs("#hoja").classList.contains("cerrando")) await esperar(220);
  qsa(".lightbox, .celebra").forEach((n) => n.remove());
  qs("#confirmar").classList.remove("abierta");
  qsa("#main, #hoja, nav, .topbar, .fab, #fab, #aviso-disco").forEach((el) => (el.inert = false));
  d.body.style.overflow = "";
  qs("#hoja").className = "hoja";
  qs("#hoja-in").innerHTML = "";
  vista.seccion = "inicio";
  store.reiniciarDemo?.();
  errores.length = 0;
  await esperar(0);
}

/** Deja la app en el estado que reportó QA: guardado rechazado por falta de nombre. */
async function hastaElRechazo({ precio = "500", nombre = "" } = {}) {
  click('#nav button[data-v="inventario"]');
  await esperar(0);
  click("#fab");
  await esperar(0);
  assert.ok(hojaAbierta(), "la hoja «Nuevo producto» tiene que abrirse");
  assert.equal(qs("#hoja-in h2").textContent, "Nuevo producto");
  if (nombre) qs("#inv-name").value = nombre;
  qs("#inv-price").value = precio;
  click("#inv-save");
  await esperar(0);
}

test("hoja: el atrás del teléfono sobre el aviso no encima un segundo aviso", async () => {
  await reiniciar();
  await hastaElRechazo();
  assert.equal(qs(".ferr span")?.textContent, "Escribí el nombre del producto");

  click("#inv-cancelar");
  await esperar(0);
  assert.ok(avisoAbierto(), "«Cancelar» con cambios pendientes pregunta antes de perderlos");
  const textoDelAviso = qs("#cv-t").textContent;

  /* Acá se trababa: `inert` no frena el atrás del sistema. */
  atrasDelTelefono();
  await esperar(20);
  assert.ok(avisoAbierto(), "sigue habiendo un aviso en pantalla");
  assert.equal(qs("#cv-t").textContent, textoDelAviso, "y es el mismo, no uno encimado");

  /* Y el aviso que quedó tiene que seguir siendo el que manda. */
  click("#cv-yes"); // «Salir sin guardar»
  await esperar(240);
  assert.equal(hojaAbierta(), false, "responder el aviso cierra la hoja: " + retrato());
  assert.equal(avisoAbierto(), false);
  assert.equal(qs("#hoja").inert, false, "la hoja no queda inerte");
  assert.ok(fondo().every((el) => !el.inert), "la app vuelve a responder: " + retrato());
  assert.equal(d.body.style.overflow, "", "el scroll del cuerpo vuelve");
  assert.deepEqual(errores, []);
});

test("hoja: tras el atrás, quedarse en la hoja la deja usable y no trabada", async () => {
  await reiniciar();
  await hastaElRechazo();
  click("#inv-cancelar");
  await esperar(0);
  atrasDelTelefono();
  await esperar(20);

  click("#cv-no"); // «Cancelar» en el aviso = quedarse editando
  await esperar(240);
  assert.ok(hojaAbierta(), "quedarse es una respuesta válida");
  assert.equal(qs("#hoja").inert, false,
    "la hoja NO puede quedar inerte sin un aviso encima: " + retrato());
  assert.ok(fondo().every((el) => el.inert),
    "y el fondo sigue fuera de alcance por detrás de la hoja: " + retrato());

  /* Lo escrito sigue ahí y todavía se puede salir sin recargar. */
  assert.equal(qs("#inv-price").value, "500", "no se perdió lo escrito");
  click("#inv-cancelar");
  await esperar(0);
  assert.ok(avisoAbierto(), "se puede volver a pedir la salida");
  click("#cv-yes");
  await esperar(240);
  assert.equal(hojaAbierta(), false, "y se sale sin recargar: " + retrato());
  assert.ok(fondo().every((el) => !el.inert));
  assert.deepEqual(errores, []);
});

test("hoja: dos atrás seguidos sobre el aviso tampoco la traban", async () => {
  await reiniciar();
  await hastaElRechazo();
  click("#inv-cancelar");
  await esperar(0);
  atrasDelTelefono();
  atrasDelTelefono();
  atrasDelTelefono();
  await esperar(20);
  assert.ok(avisoAbierto(), "sigue habiendo exactamente un aviso");

  click("#cv-yes");
  await esperar(240);
  assert.equal(hojaAbierta(), false, "y responde: " + retrato());
  assert.equal(qs("#hoja").inert, false);
  assert.ok(fondo().every((el) => !el.inert), retrato());
  assert.deepEqual(errores, []);
});

test("hoja: el aviso no deja el fondo accesible por detrás de la hoja abierta", async () => {
  await reiniciar();
  await hastaElRechazo();

  click("#inv-cancelar");
  await esperar(0);
  assert.ok(fondo().every((el) => el.inert), "mientras se decide, nada del fondo responde");
  click("#cv-no");
  await esperar(240);
  assert.ok(hojaAbierta());
  assert.ok(fondo().every((el) => el.inert),
    "al volver a la hoja el fondo sigue tapado, no accesible por detrás: " + retrato());
  assert.deepEqual(errores, []);
});

test("hoja: el guardado válido sigue funcionando igual", async () => {
  await reiniciar();
  const antes = store.db().inventory.length;
  await hastaElRechazo({ nombre: "Remera lisa", precio: "490" });

  await esperar(240);
  assert.equal(hojaAbierta(), false, "guardar cierra la hoja");
  assert.equal(store.db().inventory.length, antes + 1, "el producto se agregó");
  const nuevo = store.db().inventory.find((p) => p.name === "Remera lisa");
  assert.ok(nuevo, "el producto nuevo está en el inventario");
  assert.equal(nuevo.price, 490);
  assert.ok(fondo().every((el) => !el.inert), "el fondo vuelve a responder");
  assert.deepEqual(errores, []);
});

test("hoja: sin cambios, «Cancelar» cierra directo y no pregunta nada", async () => {
  await reiniciar();
  click('#nav button[data-v="inventario"]');
  await esperar(0);
  click("#fab");
  await esperar(0);
  assert.ok(hojaAbierta());

  click("#inv-cancelar");
  await esperar(240);
  assert.equal(avisoAbierto(), false, "sin nada escrito no hay nada que perder");
  assert.equal(hojaAbierta(), false);
  assert.ok(fondo().every((el) => !el.inert));
  assert.deepEqual(errores, []);
});

test("hoja: Escape conserva su conducta de avisar antes de perder cambios", async () => {
  await reiniciar();
  await hastaElRechazo();

  tecla("Escape");
  await esperar(20);
  assert.ok(avisoAbierto(), "Escape con cambios pendientes pregunta");
  assert.ok(hojaAbierta(), "y no cierra hasta que se responda");

  tecla("Escape"); // el aviso consume su propio Escape
  await esperar(240);
  assert.equal(avisoAbierto(), false, "el aviso se cierra y no se reabre en el mismo gesto");
  assert.ok(hojaAbierta(), "la hoja conserva lo escrito");
  assert.equal(qs("#hoja").inert, false, "y no queda inerte: " + retrato());
  assert.deepEqual(errores, []);
});

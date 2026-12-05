// tests/css.test.mjs — las hojas de estilo no se rompen en silencio.
// `npm run check` revisa la sintaxis de los .js, no la de los .css. Un
// comentario sin cerrar en CSS no da error: se traga en silencio todas las
// reglas siguientes hasta el próximo «*/» (pasó al editar cartas.css: la regla
// de la carta que sale del mazo dejó de aplicarse y la salida perdió el
// desvanecido). Esta prueba lo atrapa en todas las hojas.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const hojas = fs.readdirSync(path.join(RAIZ, "src"), { recursive: true })
  .map(String).filter(f => f.endsWith(".css")).map(f => path.join("src", f));

test("hay hojas de estilo para revisar", () => {
  assert.ok(hojas.length >= 10, `se encontraron ${hojas.length}`);
});

for (const hoja of hojas) {
  test(`${hoja}: todos los comentarios se cierran y las llaves están parejas`, () => {
    const css = fs.readFileSync(path.join(RAIZ, hoja), "utf8");
    let i = 0, sinComentarios = "";
    while (i < css.length) {
      const a = css.indexOf("/*", i);
      if (a < 0) { sinComentarios += css.slice(i); break; }
      sinComentarios += css.slice(i, a);
      const b = css.indexOf("*/", a + 2);
      const linea = css.slice(0, a).split("\n").length;
      assert.ok(b >= 0, `comentario sin cerrar en la línea ${linea}`);
      const otro = css.indexOf("/*", a + 2);
      assert.ok(otro < 0 || otro > b, `comentario de la línea ${linea} sin cerrar antes del siguiente`);
      i = b + 2;
    }
    const abren = (sinComentarios.match(/\{/g) || []).length;
    const cierran = (sinComentarios.match(/\}/g) || []).length;
    assert.equal(abren, cierran, "llaves { } desparejas");
  });
}

// pantalla-inventario.js — inventario con buscador, filtros y orden (decisión 1)
// sobre los cajones por sección (decisión B): chips de categoría con contador,
// selector de orden (más usados, A–Z, precio), vista alterna lista compacta con
// foto mini y precio, grilla 3× de siempre, editar/eliminar, lightbox y la hoja
// "Secciones". Los filtros son de pantalla: no cambian ningún dato.
import { esc, qs, qsa } from "../ui/dom.js";
import { fmt } from "../nucleo/index.js";
import { db, productos, pedidos, eliminarProducto, secciones } from "../estado/store.js";
import { vista, emitirVista } from "../estado/vista.js";
import { abrirLightbox } from "../ui/componentes/lightbox.js";
import { toast } from "../ui/componentes/toast.js";
import { confirmar } from "../ui/componentes/confirmar.js";
import { abrirEditorInventario } from "./pantalla-inventario-editor.js";
import { abrirHojaSecciones } from "./pantalla-inventario-secciones.js";
import { pintarStats } from "./pantalla-pedidos.js";
import { categoria } from "../nucleo/catalogo.js";
import { ICONO, VACIO_SVG, svgCategoria } from "../ui/iconos.js";
import { esFotoDemo } from "../datos/fotos-demo.js";
import { ayudaHTML, cablearAyudas } from "../ui/componentes/ayuda.js";
import { agruparPorSeccion } from "../nucleo/secciones.js";
import {
  avanceAnterior, avanceDetras, capas, esFinal, estadoInicial as mazoInicial, etiquetaAccesible, etiquetaIndice,
  inclinacion, ir,
} from "../ui/cartas.js";
import { animarResorte, cablearArrastre, movimientoReducido } from "../ui/arrastre.js";
import { normalizar } from "../nucleo/buscador.js";
import {
  ORDENES, ORDEN_DEFECTO, categoriaValida, filtrarInventario, ordenarInventario,
  usosPorProducto, categoriasConConteo, etiquetaOrden, hayFiltro,
} from "../nucleo/orden.js";

/* Cajones plegados por la clienta (solo estado de pantalla, no se guarda). */
const plegadas = new Set();

/** Foto o ícono de categoría cuadrado (grilla grande, fila mini). */
function thumbHTML(i, { mini = false } = {}) {
  if (i.photo) {
    return `<span class="${mini ? "fila-mini" : "inv-foto-wrap"}">${esFotoDemo(i.photo) ? `<span class="demo-marca-foto">DEMO</span>` : ""}<img class="${mini ? "fila-foto" : "inv-foto"}" src="${esc(i.photo)}" alt=""></span>`;
  }
  return `<span class="${mini ? "fila-mini fila-ph" : "inv-ph"}">${svgCategoria(i.cat)}</span>`;
}

function accionesHTML(i) {
  return `<span class="inv-acciones">
      <button class="e" data-act="edit" data-id="${i.id}" aria-label="Editar ${esc(i.name)}">${ICONO.pencil}</button>
      <button class="d" data-act="del" data-id="${i.id}" aria-label="Eliminar ${esc(i.name)}">${ICONO.trash}</button>
    </span>`;
}

function cardHTML(i) {
  return `<div class="inv-card" tabindex="0" role="button" aria-label="Ver foto de ${esc(i.name)}" data-id="${i.id}">
    ${thumbHTML(i)}
    <div class="inv-cuerpo"><h4>${esc(i.name)}</h4><p>${fmt(i.price)}${i.cat ? ` · ${esc(categoria(i.cat).label)}` : ""}</p></div>
    ${accionesHTML(i)}
  </div>`;
}

/** Fila compacta (vista alterna, variante 3): foto mini, nombre, sección y precio. */
function filaHTML(i, { seccionNombre, usos }) {
  const usada = usos.get(i.id) || 0;
  const detalle = [seccionNombre, usada === 1 ? "1 pedido" : usada > 1 ? `${usada} pedidos` : ""]
    .filter(Boolean).map(esc).join(" · ");
  return `<div class="inv-fila" tabindex="0" role="button" aria-label="Ver ${esc(i.name)}" data-id="${i.id}">
    ${thumbHTML(i, { mini: true })}
    <span class="fila-txt"><b>${esc(i.name)}</b>${detalle ? `<small>${detalle}</small>` : ""}</span>
    <span class="fila-precio monto">${fmt(i.price)}</span>
    ${accionesHTML(i)}
  </div>`;
}

/** Un cajón: nombre + acción «Organizar» con palabras (nada de flechas sueltas).
    Tocar el nombre abre/cierra las prendas; el estado se dice con «Ver/Ocultar». */
function cajonHTML(grupo, { conAcciones, modo = "grilla", usos = new Map() }) {
  const abierto = !plegadas.has(grupo.id ?? "__sin");
  const id = grupo.id || "sin";
  const n = grupo.productos.length;
  const verbo = abierto ? "Ocultar" : "Ver";
  const cab = conAcciones
    ? `<button class="sec-organizar" data-sec-act="mover" data-sec="${esc(id)}" aria-label="Organizar la sección ${esc(grupo.nombre)}">${ICONO.pencil}<span>Organizar</span></button>`
    : "";
  const cuerpo = modo === "lista"
    ? `<div class="inv-lista stagger">${grupo.productos.map(i => filaHTML(i, { seccionNombre: grupo.nombre, usos })).join("")}</div>`
    : modo === "cartas"
      ? mazoHTML(grupo)
      : `<div class="inv stagger">${grupo.productos.map(cardHTML).join("")}</div>`;
  return `<section class="sec${abierto ? "" : " plegada"}" data-sec-grupo="${esc(id)}">
    <div class="sec-cab">
      <button class="sec-toggle" data-sec-toggle="${esc(id)}" aria-expanded="${abierto}" aria-controls="sec-body-${esc(id)}" aria-label="${verbo} las prendas de ${esc(grupo.nombre)}">
        <span class="sec-nombre">${esc(grupo.nombre)}</span>
        <span class="sec-cnt">${n}</span>
        <span class="sec-ver">${verbo}</span>
      </button>
      ${cab}
    </div>
    <div class="sec-body" id="sec-body-${esc(id)}" ${abierto ? "" : "hidden"}>
      ${n
        ? cuerpo
        : `<p class="sec-vacia">Todavía no hay prendas acá. Editá una prenda y elegí esta sección.</p>`}
    </div>
  </section>`;
}

/** Vistas del inventario, en el orden en que las cicla el botón.
    El botón nombra la vista que abrirá el próximo toque, como ya hacía con
    dos; sumar una tercera no le cambia la forma ni el alto. */
const VISTAS = ["lista", "grilla", "cartas"];
const ICONO_VISTA = { lista: "filas", grilla: "grilla", cartas: "cartas" };
const NOMBRE_VISTA = { lista: "Lista", grilla: "Grilla", cartas: "Cartas" };

export function vistaValida(v) {
  return VISTAS.includes(v) ? v : "grilla";
}

/** La que abre el próximo toque: Lista → Grilla → Cartas → Lista. */
export function siguienteVista(v) {
  return VISTAS[(VISTAS.indexOf(vistaValida(v)) + 1) % VISTAS.length];
}

/** Barra del inventario: chips de categoría con contador y orden + vista. */
function barraHTML(inventario, visibles = inventario) {
  const cats = categoriasConConteo(inventario);
  const actual = categoriaValida(vista.invCategoria);
  const proxima = siguienteVista(vista.invVista);
  const chips = [{ id: "todas", label: "Todas", n: inventario.length }, ...cats]
    .map(c => `<button class="chip chip-cat${c.id === actual ? " on" : ""}" data-inv-cat="${c.id}" aria-pressed="${c.id === actual}">${esc(c.label)}<span class="n">${c.n}</span></button>`)
    .join("");
  const opciones = ORDENES.map(o => `<option value="${o.id}"${o.id === vista.invOrden ? " selected" : ""}>${esc(o.label)}</option>`).join("");
  return `<div class="inv-barra">
      <div class="chips chips-inv" id="inv-chips" role="group" aria-label="Filtrar por categoría">${chips}</div>
      <div class="invtools">
        <label class="invtools-orden">
          <span class="invtools-ico">${ICONO.ordenar}</span>
          <span class="sr-only">Ordenar por</span>
          <select id="inv-orden" aria-label="Ordenar por">${opciones}</select>
          <span class="invtools-caret">${ICONO.chevAbajo}</span>
        </label>
        <button class="invtools-vista" id="inv-vista" data-vista-actual="${vistaValida(vista.invVista)}"
          aria-label="Ver en ${NOMBRE_VISTA[proxima].toLowerCase()}" title="Ver en ${NOMBRE_VISTA[proxima].toLowerCase()}">
          ${ICONO[ICONO_VISTA[proxima]]}<span>${NOMBRE_VISTA[proxima]}</span>
        </button>
      </div>
      <div class="inv-resumen" id="inv-resumen">${esc(resumenTexto(visibles))}</div>
    </div>`;
}

function resumenTexto(visibles) {
  const cats = categoriaValida(vista.invCategoria);
  const nombre = cats === "todas" ? "" : (categoria(cats).label || "");
  const n = visibles.length;
  const cuenta = `${n} ${n === 1 ? "producto" : "productos"}`;
  const partes = [];
  if (vista.busqueda) partes.push(`Resultados para “${vista.busqueda}”`);
  if (nombre) partes.push(cuenta + " en " + nombre);
  if (!partes.length) partes.push(cuenta);
  return partes.join(" · ");
}

export function pintarInventario(main) {
  const d = db();
  const todas = secciones();
  const usos = usosPorProducto(pedidos());
  const modo = vistaValida(vista.invVista);
  /* filtro (categoría) → orden → buscador → cajones por sección */
  const filtrados = ordenarInventario(
    filtrarInventario(d.inventory, vista.invCategoria),
    vista.invOrden,
    { usos },
  );
  /* con un filtro de categoría puesto, un cajón sin prendas no aporta: se oculta */
  const conFiltro = categoriaValida(vista.invCategoria) !== "todas";
  const grupos = agruparPorSeccion(filtrados, todas, { buscar: vista.busqueda })
    .filter(g => !conFiltro || g.productos.length);
  const totales = grupos.reduce((n, g) => n + g.productos.length, 0);
  const visibles = filtrados.filter((p) => !normalizar(vista.busqueda) || normalizar(p.name).includes(normalizar(vista.busqueda)));
  pintarStats([
    { b: d.inventory.length, s: "Productos" },
    { b: todas.length, s: "Secciones" },
  ]);

  /* sin nada en el inventario: vacío con salida (no se muestran cajones) */
  if (!d.inventory.length) {
    main.innerHTML = `<div class="vacio anim-entra"><div class="viso">${VACIO_SVG.inventario}</div><b>Inventario vacío</b><p>Agregá tus productos con nombre, precio y foto.<br>Después los elegís al crear un pedido.</p><button class="btn btn-primario btn-vacio" data-acc="nuevo">Agregar producto</button></div>`;
    main.querySelectorAll("[data-acc='nuevo']").forEach(b => b.onclick = () => abrirEditorInventario(null));
    return;
  }

  const barra = barraHTML(d.inventory, visibles);

  /* sin coincidencias (buscador o filtro): vacío que explica y deja limpiar */
  if (!totales) {
    const filtro = hayFiltro({ categoria: vista.invCategoria, orden: vista.invOrden });
    const detalle = vista.busqueda
      ? `Nada coincide con “${esc(vista.busqueda)}”${categoriaValida(vista.invCategoria) !== "todas" ? ` y el filtro ${esc(categoria(categoriaValida(vista.invCategoria)).label)}` : ""}.`
      : `No hay prendas en ${esc(categoria(categoriaValida(vista.invCategoria)).label)}.`;
    main.innerHTML = `${barra}
      <div class="vacio anim-entra"><div class="viso">${VACIO_SVG.buscar}</div><b>Sin resultados</b>
        <p>${detalle} Probá con otro nombre${filtro ? " o quitá los filtros" : ""}.</p>
        ${filtro ? `<button class="btn btn-primario btn-vacio" data-acc="limpiar-filtros">Quitar filtros</button>` : ""}
      </div>`;
    cablearBarra(main);
    return;
  }

  main.innerHTML = `${barra}
    ${grupos.map(g => cajonHTML(g, { conAcciones: !vista.busqueda && (!!g.id), modo, usos })).join("")}
    <div class="sec-pie">
      <div class="sec-pie-fila">
        <button class="btn sec-nueva" data-acc="secciones">${ICONO.lista}<span>Organizar secciones</span></button>
        ${ayudaHTML("Las secciones son cajones para ordenar tus prendas. Tocar «Organizar» no borra nada: solo cambia en qué cajón se guarda cada producto.", "Para qué sirven las secciones")}
      </div>
    </div>`;

  cablearBarra(main);
  cablearGrilla(main);
  cablearMazos(main);
  cablearCajones(main);
  cablearAyudas(main);
  main.querySelectorAll("[data-acc='secciones']").forEach(b => b.onclick = () => abrirHojaSecciones());
  main.querySelectorAll("[data-acc='nuevo']").forEach(b => b.onclick = () => abrirEditorInventario(null));
}

/** El mazo de una sección: la prenda del frente completa, la siguiente
    asomando a la derecha y la anterior a la izquierda (t_b9d71566). Se
    reutiliza la tarjeta de producto del inventario, con sus mismas superficies
    y su misma tipografía. El pintado de cada carta lo hace `cablearMazos`;
    esto deja el hueco, el contador y el control para volver al inicio. */
function mazoHTML(grupo) {
  const n = grupo.productos.length;
  return `<div class="mazo" data-mazo="${esc(grupo.id || "sin")}" data-total="${n}" tabindex="-1">
    <div class="mazo-pista"></div>
    <div class="mazo-pie">
      <button type="button" class="mazo-inicio" hidden>${ICONO.inicio}<span>Volver al inicio</span></button>
      <span class="mazo-indice monto" role="status" aria-label="1 de ${n}">1 / ${n}</span>
    </div>
  </div>`;
}

/** Una carta del mazo: la misma tarjeta de producto, con foto, nombre y precio. */
function cartaHTML(i) {
  return `<article class="inv-card carta" data-id="${i.id}">
    ${thumbHTML(i)}
    <div class="inv-cuerpo"><h4>${esc(i.name)}</h4><p class="monto">${fmt(i.price)}</p></div>
  </article>`;
}

/** Lo que dura la salida de la carta que se pasó (sigue para el lado del
 *  dedo, por encima, desvaneciéndose). Mientras, en su lugar al costado
 *  aparece ella misma asomando, debajo de la nueva. */
const T_SALIDA = 220;

/** Cablea cada mazo de la pantalla: pinta sus cartas y escucha el arrastre.
 *  El gesto (punteros, umbral, resorte) es el compartido de ui/arrastre.js.
 *  Cada carta de la ventana es un nodo fijo, identificado por su índice, que
 *  sólo cambia de lugar (`data-pos`): así, al pasar, la carta que se fue se
 *  desliza hasta asomar a la izquierda en vez de desaparecer, y la siguiente
 *  llega al centro con un rebote chico (lo hacen las transiciones de
 *  cartas.css). Con prefers-reduced-motion no hay transiciones: cambio directo.
 *  - arrastrando: el frente sigue al dedo y se inclina; la que viene se acerca;
 *  - sin pasar: vuelve sola con resorte;
 *  - en la primera y la última: resistencia elástica y rebote, sin vuelta;
 *  - en la última: no asoma nada a la derecha y aparece «Volver al inicio». */
function cablearMazos(main) {
  qsa(".mazo", main).forEach(nodo => {
    const grupoId = nodo.dataset.mazo === "sin" ? null : nodo.dataset.mazo;
    const prendas = prendasDelMazo(grupoId);
    if (!prendas.length) return;
    let estado = mazoInicial(prendas.length);
    const pista = nodo.querySelector(".mazo-pista");
    const indice = nodo.querySelector(".mazo-indice");
    const alInicio = nodo.querySelector(".mazo-inicio");
    const ancho = () => pista.getBoundingClientRect().width || 242;
    const nodos = new Map();   // índice de la prenda → su carta en la pista
    let cortarResorte = () => {}, acomodo = null;

    const frente = () => nodos.get(estado.indice);
    const fijarAvance = dx => {
      pista.style.setProperty("--av-sig", avanceDetras(dx, ancho()).toFixed(3));
      pista.style.setProperty("--av-ant", avanceAnterior(dx, ancho()).toFixed(3));
    };
    const terminarAcomodo = () => {
      clearTimeout(acomodo);
      acomodo = null;
      pista.querySelectorAll(".mazo-capa.sale").forEach(c => c.remove());
    };

    /* Pone cada carta en su lugar según el estado. Las que salen de la ventana
       se quitan (ya estaban invisibles, en ±2) y las que entran se crean en
       su lugar. `animar` deja correr las transiciones de cartas.css. */
    const acomodar = ({ animar = false, entra = null } = {}) => {
      pista.classList.toggle("sin-animar", !animar);
      const ventana = capas(estado);
      const quedan = new Set(ventana.map(c => c.indice));
      for (const [i, el] of nodos) if (!quedan.has(i)) { el.remove(); nodos.delete(i); }
      for (const c of ventana) {
        let el = nodos.get(c.indice);
        if (!el) {
          el = document.createElement("div");
          el.className = "mazo-capa";
          el.innerHTML = cartaHTML(prendas[c.indice]);
          pista.appendChild(el);
          nodos.set(c.indice, el);
          if (c.indice === entra) {
            el.classList.add("entra");
            el.addEventListener("animationend", () => el.classList.remove("entra"), { once: true });
          }
        }
        el.dataset.pos = String(c.pos);
        el.style.removeProperty("--x");
        el.style.removeProperty("--inclina");
      }
      fijarAvance(0);
      if (indice) {
        indice.textContent = etiquetaIndice(estado);
        indice.setAttribute("aria-label", etiquetaAccesible(estado));
      }
      const final = esFinal(estado);
      nodo.classList.toggle("al-final", final);
      if (alInicio) alInicio.hidden = !final;
    };

    /* Mientras el dedo arrastra NO se repinta el mazo: sólo cambian variables
       de la carta del frente y de la pista (ver ui/arrastre.js). */
    const seguirDedo = dx => {
      const f = frente();
      if (!f) return;
      f.style.setProperty("--x", `${dx}px`);
      f.style.setProperty("--inclina", `${inclinacion(dx, ancho()).toFixed(2)}deg`);
      fijarAvance(dx);
    };
    acomodar();

    cablearArrastre(nodo, {
      estado: () => estado,
      guardar: e => { estado = e; },
      ancho,
      empezar: () => { terminarAcomodo(); pista.classList.add("sin-animar"); },
      pintar: seguirDedo,
      interrumpir: () => { cortarResorte(); terminarAcomodo(); },
      volver: (dx, v) => {
        pista.classList.add("sin-animar");
        cortarResorte = animarResorte(dx, v, seguirDedo);
      },
      /* El estado ya tiene la carta nueva: el contador cambia ahora, al
         soltar. La que se pasó sigue para el lado del dedo, por encima y
         desvaneciéndose (no vuelve hacia el centro), y en su lugar al costado
         aparece ella misma asomando: se ve adónde fue. La nueva llega al
         centro con un rebote chico (transición de cartas.css). */
      pasar: (paso, dx) => {
        const idSale = estado.indice - paso;
        const sale = nodos.get(idSale);
        if (movimientoReducido() || !sale) { acomodar(); return; }
        nodos.delete(idSale);
        acomodar({ animar: true, entra: idSale });
        const lado = Math.sign(dx) || -paso;
        sale.classList.add("sale");
        sale.dataset.pos = "0";
        sale.style.setProperty("--x", `${lado * ancho() * 1.15}px`);
        sale.style.setProperty("--inclina", `${lado * 8}deg`);
        acomodo = setTimeout(terminarAcomodo, T_SALIDA);
      },
    });

    /* Volver al inicio: el mazo se arma de nuevo desde la primera, que entra
       desde la izquierda. El foco pasa al mazo, porque el botón se esconde. */
    alInicio?.addEventListener("click", () => {
      cortarResorte();
      terminarAcomodo();
      estado = ir(estado, 0);
      nodos.forEach(el => el.remove());
      nodos.clear();
      acomodar();
      const f = frente();
      if (f && !movimientoReducido()) {
        f.classList.add("vuelve");
        f.addEventListener("animationend", () => f.classList.remove("vuelve"), { once: true });
      }
      nodo.focus({ preventScroll: true });
    });

    nodo.addEventListener("click", e => {
      const carta = e.target.closest('.mazo-capa[data-pos="0"] .carta');
      if (!carta) return;
      abrirLightbox((prendas.find(p => p.id === carta.dataset.id) || {}).photo);
    });
  });
}

/** Las prendas de una sección, en el orden que ya resolvió la pantalla. */
function prendasDelMazo(grupoId) {
  const d = db();
  const usos = usosPorProducto(pedidos());
  const filtrados = ordenarInventario(
    filtrarInventario(d.inventory, vista.invCategoria), vista.invOrden, { usos },
  );
  const grupo = agruparPorSeccion(filtrados, secciones(), { buscar: vista.busqueda })
    .find(g => (g.id || "sin") === (grupoId || "sin"));
  return grupo ? grupo.productos : [];
}

/** Chips, orden y vista alterna: filtran sin tocar los datos. */
function cablearBarra(main) {
  main.querySelectorAll("[data-inv-cat]").forEach(b => b.onclick = () => {
    vista.invCategoria = categoriaValida(b.dataset.invCat);
    emitirVista();
  });
  const sel = main.querySelector("#inv-orden");
  if (sel) sel.onchange = () => {
    vista.invOrden = sel.value;
    emitirVista();
  };
  const btn = main.querySelector("#inv-vista");
  if (btn) btn.onclick = () => {
    vista.invVista = siguienteVista(vista.invVista);
    emitirVista();
  };
  main.querySelectorAll("[data-acc='limpiar-filtros']").forEach(b => b.onclick = () => {
    /* deja el inventario entero a la vista: categoría, orden y buscador */
    vista.invCategoria = "todas";
    vista.invOrden = ORDEN_DEFECTO;
    vista.busqueda = "";
    const buscador = qs("#search");
    if (buscador) buscador.value = "";
    emitirVista();
  });
}

function cablearGrilla(main) {
  qsa(".inv-card, .inv-fila", main).forEach(card => {
    card.onclick = e => {
      if (e.target.closest(".inv-acciones")) return;
      card.focus({ preventScroll: true });
      abrirLightbox((productos().find(x => x.id === card.dataset.id) || {}).photo);
    };
    card.onkeydown = e => { if (e.target === card && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); card.click(); } };
  });
  qsa(".inv-acciones button", main).forEach(b => b.onclick = async e => {
    e.stopPropagation();
    const p = productos().find(x => x.id === b.dataset.id);
    if (b.dataset.act === "del") {
      if (!(await confirmar({ title: "¿Eliminar este producto?", msg: "Se quita del inventario. Los pedidos ya guardados no cambian.", ok: "Eliminar producto" }))) return;
      eliminarProducto(p.id);
      toast("Producto eliminado");
    } else abrirEditorInventario(p);
  });
}

/* Plegar/desplegar un cajón repinta solo ese cajón (no la pantalla entera). */
function cablearCajones(main) {
  qsa(".sec-toggle", main).forEach(btn => {
    btn.onclick = () => {
      const clave = btn.dataset.secToggle === "sin" ? null : btn.dataset.secToggle;
      if (plegadas.has(clave)) plegadas.delete(clave); else plegadas.add(clave);
      const sec = btn.closest(".sec");
      const abierto = !plegadas.has(clave);
      btn.setAttribute("aria-expanded", String(abierto));
      const nombre = btn.querySelector(".sec-nombre").textContent;
      const verbo = abierto ? "Ocultar" : "Ver";
      btn.setAttribute("aria-label", `${verbo} las prendas de ${nombre}`);
      const etiqueta = btn.querySelector(".sec-ver");
      if (etiqueta) etiqueta.textContent = verbo;
      sec.classList.toggle("plegada", !abierto);
      const cuerpo = sec.querySelector(".sec-body");
      if (cuerpo) cuerpo.hidden = !abierto;
    };
  });
  /* las acciones de la cabecera las resuelve la hoja de secciones */
  qsa("[data-sec-act]", main).forEach(b => b.onclick = e => {
    e.stopPropagation();
    const id = b.dataset.sec === "sin" ? null : b.dataset.sec;
    abrirHojaSecciones({ seccionId: id, accion: b.dataset.secAct });
  });
}

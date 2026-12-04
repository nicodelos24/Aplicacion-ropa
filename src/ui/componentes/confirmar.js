// confirmar.js — confirmación neutral accesible (foco atrapado, Escape, click afuera = No).
import { qs } from "../dom.js";
import { ICONO } from "../iconos.js";

const cov = () => qs("#confirmar");

/* Hay un solo #confirmar en el documento, así que no puede haber dos avisos a
   la vez: el segundo pisaría los `onclick` del primero —que entonces no se
   resuelve nunca— y su copia del `inert` del fondo, dejando la app trabada.
   Pasaba de verdad: `inert` frena toques y teclado pero NO el botón atrás del
   teléfono, así que el atrás sobre un aviso abierto disparaba un segundo
   confirmar(). Un pedido nuevo mientras hay uno abierto se responde que no:
   la pregunta que ya está en pantalla sigue siendo la que manda.
   La condición se lee del DOM y no de una variable propia: si alguna vez algo
   cierra el aviso por fuera, esto se destraba solo en vez de quedar mudo. */
const avisoEnPantalla = () => !!cov()?.classList.contains("abierta");

export function confirmar(o) {
  if (avisoEnPantalla()) return Promise.resolve(false);
  return new Promise(res => {
    const c = cov();
    const danger = o.danger === undefined ? true : !!o.danger;
    qs(".cic", c).className = "cic " + (danger ? "danger" : "info");
    qs(".cic", c).innerHTML = ICONO.alert;
    qs("#cv-t", c).textContent = o.title;
    qs("#cv-p", c).textContent = o.msg || "";
    const si = qs("#cv-yes", c), no = qs("#cv-no", c);
    si.textContent = o.ok || "Aceptar";
    si.className = "cbtn-yes" + (danger ? "" : " neutral");

    const trigger = document.activeElement;
    const fondo = [qs("#main"), qs("#hoja"), qs("nav")].filter(Boolean);
    /* Se conserva el `inert` que cada uno traía en vez de asumir `false`: este
       aviso se abre casi siempre SOBRE una hoja modal, que ya había dejado el
       fondo fuera de alcance. Devolverlo a `false` al responder reabría el
       fondo por detrás de una hoja todavía abierta. */
    const inertAntes = fondo.map(el => el.inert);
    fondo.forEach(el => (el.inert = true));
    c.classList.add("abierta");

    let listo = false;
    const done = v => {
      if (listo) return; listo = true;
      c.classList.remove("abierta");
      document.removeEventListener("keydown", onKey);
      fondo.forEach((el, i) => (el.inert = !!inertAntes[i]));
      if (trigger && trigger.focus) try { trigger.focus(); } catch {}
      no.onclick = si.onclick = c.onclick = null;
      res(v);
    };
    no.onclick = () => done(false);
    si.onclick = () => done(true);
    c.onclick = e => { if (e.target === c) done(false); };
    const onKey = e => {
      if (e.key === "Escape") {
        /* el aviso consume su Escape: si subiera a window, el cierre de la hoja
           de abajo volvería a pedir confirmación en el mismo gesto */
        e.preventDefault();
        e.stopPropagation();
        done(false);
      }
      else if (e.key === "Tab") {
        const f = [no, si];
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[1].focus(); }
        else if (!e.shiftKey && (i < 0 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    (o.focusNo === undefined ? danger : o.focusNo) ? no.focus() : si.focus();
  });
}

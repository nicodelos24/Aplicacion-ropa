# Aplicacion-ropa — protocolo entre agentes (leer al empezar cualquier tarea)

Este repo es la **segunda versión mejorada de Ropa**. El plan, los hallazgos de revisión/QA y el índice de capturas de la versión actual se copiaron aquí como base del nuevo desarrollo; el código se adapta a partir del repo `Ropa` (`/home/nico/Documentos/GitHub/Ropa`).

## Documentación vigente

- **README.md**: estado del proyecto y cómo partir del repo `Ropa`.
- **PLAN.md**: plan completo de la segunda versión (estado v35 + hallazgos P1/P2/P3 pendientes UX34–36, prioridades y aceptación).
- **INDICE-CAPTURAS.md**: índice único de capturas de Nico, Alba, Bianca y Orion/QA (histórico de la v1, referencia para la v2).
- **Revision-Bianca-*.md** y **QA-Orion-*.md**: informes de revisión visual y QA funcional por versión (histórico de la v1).

## Reglas vigentes

- Nada de contraseñas ni datos de clientas en cualquier archivo del repo.
- Las capturas se guardan en `capturas/AAAA-MM-DD/` y se enlazan desde `INDICE-CAPTURAS.md`; no borrar evidencia histórica.
- Los cambios de código se hacen en worktrees bajo `.worktrees/` con ramas nombradas, no directo en master; no hacer push sin avisar a Nico.

## Regla de diseño: todo se entiende mirando (pedido explícito del dueño)

La app tiene que leerse **de un vistazo**, sin detenerse a leer ni a pensar qué hace cada cosa.
El **color, el tamaño, la posición y la animación** cargan con el significado.

- **Nada de texto instructivo.** Una frase que explica lo que la pantalla ya muestra («tocá una
  cuota para ver el detalle», «usá los filtros para acotar») es ruido y se saca.
- Si algo queda ambiguo al limpiar texto, se resuelve con **color, ícono, jerarquía o movimiento**,
  nunca agregando otra frase.
- **Los filtros no pueden ser un muro de controles.** Pocos, con estado visible y en un solo lugar.
- **Tarjetas apiladas que se puedan arrastrar** (dejar el dedo y deslizar) donde haya tarjetas
  superpuestas: es el gesto que el dueño espera y lo que hace que se sienta profesional.
- Lo visual no es decoración: es lo que hace la app vendible.


## Flujo de trabajo en Hermes (vigente)

1. **La tarea se hace en el chat visible del agente**, nunca en un worker invisible. El tablero kanban es el registro, no el lugar donde se ejecuta.
2. **Navegar:** panel nativo de Hermes primero → si no responde, **tres intentos con 30 segundos reales** entre cada uno → recién entonces el MCP del agente (Chromium visible). Al terminar, cerrar pestañas y navegador.
3. **Git:** cada agente commitea **solo en su rama**; el push/merge a `main` lo hace únicamente el coordinador.
4. **Probar:** lo que haya que mostrar va en una **URL pública** (Nico prueba desde el celular, casi nunca en la misma wifi). El servidor local es solo para desarrollo.
5. **Diseño y negocio:** lo que afecta al producto lo decide Nico; no se tocan tamaños de botones sin autorización.
6. Las reglas completas están en la skill `nico-como-trabaja`.

## Coordinación entre agentes (regla del dueño, 2026-12-05)

Hay dos proyectos en paralelo: **Xime-clases** y **Ropa v2 (Aplicacion-ropa)**.

- **Un agente no toma dos tareas a la vez.** Si ya tiene una tarjeta en curso, no se le suma otra
  hasta que la cierre.
- **Nadie arranca por su cuenta.** El disparador es la tarjeta asignada más el encargo en el chat
  del agente. Decir «yo lo hago» en la sala de coordinación no arranca nada.
- **No se pisan archivos.** Cada uno trabaja en su worktree y su rama; antes de tocar algo, mirar el
  tablero. Los dos proyectos son repos distintos: el trabajo de uno no bloquea al otro.
- **Las entregas y publicaciones las hace el coordinador.** Si hace falta otro agente, se le pide al
  coordinador, no se coordina en paralelo entre agentes.

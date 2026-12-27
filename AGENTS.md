# AGENTS.md — MiFiado

> Lee este archivo primero, luego `docs/PROJECT_STATE.md` y el doc del módulo a tocar.

## Qué es

Cuaderno digital de fiados para tenderos (Colombia): clientes, fiados, abonos e
historial. Offline-first, liviano, sin POS/inventario/DIAN.

## Reglas obligatorias

1. **Nunca eliminar una función sin autorización explícita del dueño.**
2. **Documenta en el mismo cambio**: reglas → `docs/02-business-rules.md`; datos/sync → `docs/03`/`04`; decisión nueva → `docs/08-decisions.md` + `PROJECT_STATE.md`.
3. **Componentes compartidos siempre** (`src/ui`): prohibido copiar un botón en una pantalla.
4. **Tokens y cuadrícula** (`src/styles/tokens.css`): espaciados múltiplos de 4/8, sin valores arbitrarios.
   - **`#app` NO define ancho global** (sin `max-width`/`padding` en `tokens.css`). Cada entrada define el suyo: app tendero = `.merchant-shell` (560px móvil, expansible en escritorio vía `src/app/app.css`), landing/admin = contenedor 1100px (`docs/06`). Nunca reintroducir un tope global en `#app`.
   - **Sin textos entre paréntesis en la interfaz:** ningún texto visible para el usuario lleva aclaraciones entre paréntesis —ni en etiquetas, botones, títulos, avisos o prompts— (nada de «Usuario (se crea solo…)», «…(opcional)», «…(mínimo 6)»). La aclaración no se reformula: se elimina completa; el usuario no necesita esa explicación para usar el control. Excepción: solo formatos técnicos inevitables y con autorización del dueño.
   - **Alineación entre vecinos:** tarjetas en la misma fila tienen igual altura (`stretch`) y sus acciones primarias comparten la línea inferior con `.card-actions` (`margin-top:auto`) al final de la tarjeta. Prohibido que el contenido extra de una tarjeta desplace su botón respecto al vecino (botones verdes desnivelados). Detalle en `docs/06`.
5. **La UI nunca toca la BD**: `UI → dominio/servicios → repositorio → (IndexedDB | API)`.
6. **Dinero = COP enteros > 0.** Nada de flotantes.
7. **El ledger manda**: el saldo se calcula de los movimientos; nunca se edita a mano ni se borra un movimiento (se reversa).
8. **Aislamiento por negocio en el servidor** (`business_id` desde la sesión, nunca del cliente) — Fase 2.
9. **Rendimiento primero**: JS inicial ≤150 KB gzip, pantallas de 320 px, celulares antiguos. **Responsive obligatorio** (mobile-first, breakpoints canónicos 768/1024px, sin overflow a 320px; detalle en `docs/03` y `docs/06`).
10. **Una acción = una sola entrada visible por pantalla.** Prohibido repetir la misma función con dos botones, pestañas o secciones que hacen lo mismo o llegan al mismo formulario (ej.: «Ver clientes» + lista en Inicio + pestaña Clientes; «Nuevo fiado» y «Recibir abono» si el formulario ya trae el selector Fiado/Abono). Si una función nueva unifica a otras, se retira la entrada duplicada en el mismo cambio (con la autorización de la regla 1 cuando se elimina una función). Antes de agregar un botón/pantalla, revisar si la acción ya existe en esa pantalla.
11. **Cambios mínimos, sin rediseños sorpresa.** Ante una observación puntual (un botón desalineado, un texto, un color), corregir **solo ese punto** conservando el resto del layout aprobado. Prohibido aprovechar una corrección para rediseñar por completo una pantalla, popup o flujo sin mostrar antes una propuesta y tener la aprobación explícita del dueño. Si el alcance es ambiguo, preguntar antes de tocar. Al cerrar el cambio, verificar visualmente el resultado en móvil y escritorio (captura o revisión del layout) y decir qué se conservó y qué cambió.

## Dónde va cada cosa

- `src/domain/` reglas puras del ledger (testeables sin UI)
- `src/data/` Dexie + repositorio + exportación/respaldo
- `src/ui/` componentes únicos · `src/app/` pantallas
- `src/styles/tokens.css` tokens, cuadrícula y estilos de componentes

## Publicación

Por instrucción del dueño, cada actualización de la app se compila, prueba y publica directamente en producción en Cloudflare Pages `mifiado` (rama `main`). Verificar la página publicada después del despliegue. Publicar API o migraciones solo cuando el cambio las requiera.

# 08 — Registro de decisiones

## Del dueño (cuestionario, 10 secciones)
Reglas financieras, flujos del tendero, dispositivos, sync sin internet,
seguridad/recuperación, infraestructura $0 sin dominio, compatibilidad,
comercialización anual y calidad: ver texto completo en `01-product-requirements.md`
y `02-business-rules.md`.

## Técnicas (planificación)
- Preact + TypeScript + Vite; IndexedDB/Dexie local; Cloudflare (Workers+D1+Pages) en Fase 2 — pendiente verificar límites gratuitos vigentes.
- Login sin correo: usuario del negocio + contraseña, WhatsApp opcional, código de recuperación único.
- Plan comercial único **anual $39.900** (reemplaza la idea temprana de pago único).
- Ledger inmutable con reversas como fuente de verdad.
- Recargos diseñados pero desactivados hasta revisión legal.

## Correcciones técnicas
- **2026-12-24 — Auth desde la landing sin query string.** El service worker generado por `vite-plugin-pwa` usaba `index.html` como fallback de navegación; una navegación a `/app.html?auth=1` no coincidía con el precache (Workbox solo ignora `utm_*`/`fbclid`) y servía la landing otra vez, por lo que el botón «Entrar» parecía no hacer nada. Decisión: (1) `workbox.ignoreURLParametersMatching: [/.*/]` para que las navegaciones con query resuelvan contra el precache; (2) la landing abre el auth con la bandera `sessionStorage.mifiado-open-auth` y navega a `/app.html` sin query (la app la consume al montar); se conserva `?auth=1` por compatibilidad. Única interfaz de auth: `src/ui/AuthModal.tsx`, invocada desde landing y Ajustes.

## Al agregar una decisión
Entrada aquí con fecha + reflejarla en el doc del módulo y en `PROJECT_STATE.md`.

- **2026-12-25 — Regla de cambios mínimos (AGENTS.md n.º 11).** Una corrección puntual no autoriza un rediseño completo: se conserva el layout aprobado y se toca solo lo observado; todo rediseño requiere propuesta y aprobación previa del dueño. Nació de una sobrecorrección en la ficha del cliente (se pasó a una columna cuando bastaba fijar la posición de sus botones), que fue revertida conservando el arreglo mínimo.
- **2026-12-25 — Regla anti-duplicación de funciones (AGENTS.md n.º 10).** Una acción tiene una sola entrada visible por pantalla. Las duplicaciones venidas de fases anteriores (lista de clientes repetida en Inicio, botón «Ver clientes» y pestaña Clientes; botones separados de fiado/abono existiendo el selector en el formulario; ficha que se abría sola al crear) se unificaron el mismo día. Al agregar una entrada que unifica a otras, la duplicada se retira en el mismo cambio.
- **2026-12-25 — Piloto Fase 4: consentimiento registrado, sin tocar el login.** Al crear una cuenta, el `AuthModal` único exige marcar la casilla del aviso de privacidad del piloto (`piloto-2026-12-25-v1`, en `src/domain/privacy.ts` y texto completo en `docs/pilot/aviso-privacidad-piloto.md`); el servidor valida la versión y guarda `consents(versión, fecha, usuario, negocio)`. El flujo de **login no cambia** (cuentas previas no se bloquean). El teléfono de un cliente solo se guarda con la autorización que registra el tendero (`data_consent_at`). Soporte: `support_grants` temporales (48 h) + `support_tickets` + `audit_log`; ampliación gratuita del piloto por `/admin/pilot-extend` (monto 0, sin cambiar precios ni reglas). Pendiente comercial (fuera del piloto): formalización/RUT/registro mercantil, política formal y pasarela de pago.
- **2026-12-25 — El inicio de sesión vive en la landing, no en la app.** Al dar «Entrar», el fondo ya no es el panel de fiados sino la página principal: la landing presenta el mismo `AuthModal` compartido (`src/ui/AuthModal.tsx`) y al autenticar navega a `/app.html`. La app ya no renderiza el modal ni lo abre al entrar; el botón de Ajustes enlaza de vuelta a la landing con la bandera `sessionStorage.mifiado-open-auth`. La PWA instalada arranca en `/` (landing). Reemplaza el mecanismo anterior (`?auth` + bandera leída por la app).

## Seguimiento de cobros
Mantener la grilla y el orden elegido. Mostrar antigüedad en la tarjeta, último abono en la ficha y compromisos de hoy o vencidos en Inicio. Una fecha local por cliente y un único menú de WhatsApp con estado de cuenta y cobro editable. Sin envíos automáticos.

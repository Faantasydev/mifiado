# Estado del proyecto — MiFiado

## Hecho (Fase 0 + Fase 1 local)

- Pilares: componentes reutilizables (`src/ui`), tokens/cuadrícula (`src/styles/tokens.css`), dominio del ledger puro y testeado (`src/domain/ledger.ts` + tests), repositorio IndexedDB/Dexie (`src/data`).
- App PWA instalable y offline: clientes (solo nombre/apodo, teléfono y límite opcionales), saldo inicial del cuaderno, fiados/abonos con fecha retroactiva, rechazo de sobrepago, anulación por reversa conservando historial, límite por cliente con advertencia, buscador, deuda total, compartir por WhatsApp, exportar Excel (CSV) y PDF (imprimir), respaldo JSON exportar/restaurar, PIN local opcional, indicador de movimientos sin respaldar.
- Verificar: `npm run build` y `npm test` en verde.

## Fase 2 implementada en local (sin desplegar)

- API en `apps/api/` (Worker + D1, migración `0001_init.sql`): registro/login sin correo (PBKDF2 + token por dispositivo), `/me` con estado de suscripción, `/sync/push` idempotente con validación de sobrepago multi-dispositivo, `/sync/pull` incremental.
- Cliente: pantalla de cuenta (Entrar/Crear negocio), sync automática al abrir, botón «Sincronizar ahora», indicador real de pendientes y errores de sync por movimiento, regla 7 días offline (solo lectura), dirección del servidor configurable en Ajustes.
- Verificado: tests 9/9 + E2E local con Wrangler/D1 local (registro, login, push/pull, idempotencia, rechazo de sobrepago, 401 con clave mala).
- **Despliegue en curso**: BD D1 remota creada (`8525ef61…`) y migración `0001_init.sql` aplicada en remoto; `database_id` real puesto en `wrangler.toml`. Worker publicado en https://mifiado-api.ryanknight0926.workers.dev (el subdominio gratuito de la cuenta es `ryanknight0926`) y verificado E2E en remoto (registro/login/push/pull, datos de prueba eliminados). La app apunta por defecto a esa URL. Cuenta de prueba local usada en la verificación: `miscelaneasanjose` / `clave123` (solo en la BD local de desarrollo).

## Fase 3 implementada y desplegada

- Enforcement de suscripción en servidor (`/sync/push` rechaza movimientos si `suspended`; pull siempre permitido) y en cliente (solo lectura si suspendido o >7 días offline).
- Panel admin (`https://mifiado.pages.dev/admin`, construido desde `admin.html`): login admin con secreto `ADMIN_PASSWORD`, lista de negocios, registrar pago anual (defecto $39.900 → activa 365 días + 3 de gracia), suspender y restablecer contraseña (revoca sesiones). Límite de 10 intentos de login / 15 min en login tendero y admin.
- Página comercial publicada en la raíz de Pages: https://mifiado.pages.dev/ (landing para tenderos, `index.html` + `src/landing/`); la app del tendero vive en `/app.html` (URL de inicio/PWA) y el panel en `/admin.html` → `/admin`. API: https://mifiado-api.ryanknight0926.workers.dev/
- Verificado E2E en remoto: trial acepta push → admin suspende → push rechazado → pago admin → `active` → push aceptado. Datos de prueba eliminados.

## Correcciones 2026-12-24

- **Entrada a auth desde la landing arreglada**: el modal único `src/ui/AuthModal.tsx` se comparte entre landing y Ajustes. La landing abre el auth con `sessionStorage.mifiado-open-auth` (navega a `/app.html` sin query) y se configuró Workbox (`ignoreURLParametersMatching: [/.*/]`) porque el service worker servía la landing para `/app.html?auth=1`. Detalle en `docs/08-decisions.md`.

## Historial/auditoría local (desde 2026-12-25)

- Pantalla **Historial** en la app: línea de tiempo con todos los movimientos del ledger (todos los clientes, con monto firmado, fecha efectiva, dispositivo y estado de respaldo) más los eventos de actividad locales (`audit_events` en IndexedDB v3: cliente creado/archivado, sesión, PIN, respaldos, exportaciones y autorización de soporte), con búsqueda y filtros Todo/Movimientos/Actividad. Ver detalle en `docs/04`.

## Fase 4 en curso — piloto suave (desde 2026-12-24)

- Kit del piloto listo: `docs/09-pilot-launch.md` (objetivos, onboarding 10 min, métricas y criterios de salida), `docs/pilot/whatsapp-invitacion.md` (invitación, consentimiento breve, seguimiento y cierre), `docs/pilot/seguimiento.csv` (negocio, días de uso, operaciones, dificultades, incidencias, sugerencias, uso sin asistencia).
- Salud verificada: `bash scripts/pilot-check.sh` → app/admin/API 200, API sin sesión 401.
- Respaldo remoto de la BD al inicio: `backups/mifiado-piloto-2026-12-24.sql` (git-ignorado).
- **Deuda aceptada por el dueño**: depuración visual integral diferida; en el piloto solo se corrige lo que impida registrar movimientos. Documentos legales formales siguen pendientes (el piloto usa consentimiento breve y datos mínimos).

## Fase 4 — preparación del piloto (2026-12-25)

- **Privacidad/consentimiento**: aviso del piloto en lenguaje sencillo (`docs/pilot/aviso-privacidad-piloto.md`, responsable Andrés Julián Marín Caballero, Curití; ajulian26@hotmail.com / WhatsApp +57 304 309 9892). Casilla obligatoria y desmarcada al crear la cuenta en el `AuthModal` único; el backend valida la versión `piloto-2026-12-25-v1` y registra `consents(versión, fecha, usuario, negocio)` en D1 (migración `0003_pilot.sql`, con respaldo previo). El login no cambia. El teléfono de un cliente solo se guarda marcando su autorización (`data_consent_at`).
- **Panel admin del piloto**: última conexión y última sync por negocio, movimientos, estado del consentimiento, «Ampliar piloto gratis» (sin cobro, `/admin/pilot-extend`), registro de incidencias/soporte, autorizaciones temporales del comerciante (48 h) y auditoría de acciones. Sin autorización vigente no se revisa información financiera particular.
- **App**: acceso a soporte por WhatsApp/correo en Ajustes y en el modal de cuenta, indicador discreto de pendientes, botón de instalación PWA cuando el celular lo ofrece y 3 pasos breves (cliente → fiado → abono) en el estado vacío. Sin tutoriales obligatorios ni servicios pagos.
- **Inicio en una sola página** (2026-12-25, decisión del dueño): sin dock inferior ni pantalla separada de Clientes; «⚙ Ajustes» abre Ajustes y «← Volver» regresa. El alta de cliente es inline en Inicio, no una pantalla nueva. En escritorio: total compacto a todo el ancho, buscador sobre la lista y clientes en 3 columnas (`docs/06`).
- **Pendiente antes del lanzamiento comercial** (no en el piloto): formalización comercial, RUT, registro mercantil, política/términos formales y pasarela de pago. Sin facturación electrónica, inventario, POS ni recargos.
- **Desplegado el 2026-12-25**: respaldo D1 previo en `backups/mifiado-piloto-fase4-2026-12-25.sql` (git-ignorado), migración `0003_pilot.sql` aplicada en remoto, API y Pages (landing/app/admin) publicados; `scripts/pilot-check.sh` en verde y el registro sin consentimiento rechazado en producción (400). Verificado en local con D1: aislamiento entre negocios, push idempotente, rechazo de sobrepago, pull en otro «dispositivo», login sin cambios, grant de soporte, extensión gratuita, ticket, auditoría y reset.

## Pendiente tras el piloto

- **Fase 2 (despliegue)**: publicar la API y apuntar la PWA a esa URL.
- **Fase 3**: suscripción anual $39.900, prueba 7 días, gracia 3 días, suspensión, panel admin privado con pagos manuales, soporte/auditoría, recuperación por WhatsApp.
- **Fase 4**: pocos negocios reales. Futuro: Capacitor/Play Store, dominio, empleados, recargos (solo con revisión legal).

## Sin empezar

- Lanzamiento comercial: formalización, RUT, registro mercantil, documentos legales formales y pasarela de pago (ver Fase 4).

## Publicación de la app

El dueño solicita publicar cada actualización directamente en Cloudflare Pages `mifiado`, rama `main`. El orden de clientes por deuda se publica con mayor a menor por defecto y opción inversa.

## Seguimiento de cobros
Antigüedad, último abono, compromiso por fecha con aviso en Inicio y cobro amable por WhatsApp. Los compromisos se respaldan por JSON y permanecen en el dispositivo sin sync remota.

El alta de cliente permite registrar el compromiso de pago junto con la deuda inicial.

El alta de cliente usa el modal compartido y presenta sus campos en un solo formulario.

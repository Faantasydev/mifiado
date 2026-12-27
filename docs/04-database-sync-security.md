# 04 — Base de datos, sincronización y seguridad

## Esquema remoto (Fase 2, D1 compartida, aislamiento por `business_id`)
`businesses(id,name,slug,phone)` · `users(id,business_id,username,password_hash,role)` · `devices/sessions(id,user_id,token_hash,last_seen_at,revoked_at)` · `customers(id,business_id,name,phone,credit_limit,archived_at,version,updated_at)` · `transactions(id,business_id,customer_id,type,amount_cop,description,reversal_of,effective_date,recorded_at,device_id,synced_at)` · `subscriptions(business_id,status,trial_ends_at,period_ends_at,grace_ends_at)` · `payments(id,business_id,amount_cop,method,confirmed_by,confirmed_at)` · `audit_logs` · `support_grants(business_id,expires_at)`. El saldo se calcula del ledger, no se guarda como verdad.

**Login sin correo:** usuario del negocio + contraseña, WhatsApp opcional, código de recuperación mostrado una vez; si se pierde, soporte por WhatsApp con verificación (queda en auditoría). Hash PBKDF2-SHA256 con sal. `business_id` siempre desde la sesión.

## Sync (Fase 2)
1. Movimiento nace local con UUID → cola persistente → usable 100% offline.
2. Al conectar: subida por lotes, servidor deduplica por UUID (idempotencia).
3. Bajada incremental por `synced_at`.
4. Conflictos: ledger se anexa sin conflicto; datos de cliente = último escritor gana (`version`); abono que otro dispositivo dejó por encima de la deuda → rechazado al sync y marcado «por corregir», nunca perdido en silencio.
5. Offline máx. 7 días: la autorización cacheada vence a más tardar 7 días tras la última sync → solo lectura hasta sincronizar.
6. Indicador discreto de pendientes (ya visible en Fase 1 como conteo local).

## Seguridad/privacidad
HTTPS · admin separado con 2FA y sesiones cortas (`05`) · soporte solo con grant autorizado + auditoría · PIN local opcional = bloqueo de interfaz (IndexedDB no va cifrado por el PIN; decirlo en la UI) · datos mínimos (Ley 1581/2012), política de privacidad y términos antes de vender, exportar/borrar cuenta a petición.

## Piloto (Fase 4, migración `0003_pilot.sql`)
- `consents(business_id,user_id,privacy_version,accepted_at)`: el registro exige `privacyAccepted=true` + versión vigente (`piloto-2026-12-25-v1`, validada en backend); el login existente no cambia. Aviso: `docs/pilot/aviso-privacidad-piloto.md`.
- `audit_log(actor,business_id,action,detail,created_at)`: pago, suspensión, reset, extensión gratuita del piloto, incidencias y autorizaciones admin/comerciante.
- `support_tickets(business_id,category,title,detail,status)`: incidencias reportadas (panel o cuenta del comerciante).
- `support_grants(business_id,granted_by_user_id,purpose,expires_at,revoked_at)`: autorización temporal del comerciante (48 h) para revisión de soporte; sin fila vigente no se accede a datos financieros particulares.
- `customers.data_consent_at`: autorización del cliente para guardar su teléfono, registrada por el tendero y sincronizada.
- `/admin/pilot-extend`: amplía gratis la prueba (fila en `payments` con monto 0, método `piloto-gratuito`); no borra ni exporta datos automáticamente. Respaldo D1 antes de aplicar la migración.

## Historial de auditoría local (pantalla Historial)
La app guarda un registro local de actividad en IndexedDB (`audit_events`, v3): cliente creado/archivado, sesión iniciada/cerrada, cuenta creada, PIN activado/desactivado, respaldo descargado/restaurado, datos exportados y autorización de soporte. Los movimientos financieros no se duplican ahí: el Historial los deriva del ledger (`transactions`) y los fusiona con los eventos no financieros en una sola línea de tiempo (buscable y filtrable). Los eventos de actividad **no se sincronizan** (viven en este equipo); los movimientos sí, vía el protocolo de sync existente.

Los compromisos se guardan en settings por clave promise: seguida del ID del cliente. Se incluyen en el JSON v2 y se admiten respaldos anteriores. Son locales, sin sincronización automática ni notificaciones fuera de la app. El enlace de WhatsApp se abre solo a petición del tendero.

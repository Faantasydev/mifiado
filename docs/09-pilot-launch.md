# 09 — Fase 4: piloto suave (lanzamiento con pocos negocios)

> Estado: **en curso desde 2026-12-24**. El dueño difiere la depuración
> visual completa; el piloto se enfoca en uso real, datos y fricción de flujo.

## Objetivo

Que **2–3 tenderos reales** usen MiFiado en su negocio durante **7 días**
reemplazando (o respaldando) su cuaderno, y medir si el flujo funciona sin
ayuda. Éxito del piloto ≠ ventas: es evidencia para decidir la venta.

## Criterios de entrada (verificados al iniciar)

- [x] App pública: https://mifiado.pages.dev/ (HTTP 200)
- [x] API pública: https://mifiado-api.ryanknight0926.workers.dev/ (health 200)
- [x] Panel admin operativo: https://mifiado.pages.dev/admin (pagos/suspensión/reset)
- [x] Suscripción con prueba de 7 días activa por negocio piloto
- [x] Respaldo remoto de la BD hecho al inicio del piloto (`scripts/pilot-check.sh` + export D1)

## Antes de invitar (pendientes conocidos, aceptados para piloto)

- Depuración visual integral: **diferida por decisión del dueño** (2026-12-24).
  Solo se corrige en el piloto lo que impida registrar un fiado/abono.
- Aviso de privacidad del piloto: **listo** (`docs/pilot/aviso-privacidad-piloto.md`,
  versión `piloto-2026-12-25-v1`). Se acepta con casilla obligatoria en el
  `AuthModal` único al **crear** la cuenta (el login no cambia) y el servidor
  lo valida y lo registra en D1 (`consents`: versión, fecha, usuario, negocio).
  Responsable: Andrés Julián Marín Caballero, Curití (Santander); contacto
  ajulian26@hotmail.com / WhatsApp +57 304 309 9892. El teléfono de un cliente
  solo se guarda si el tendero marca su autorización (`data_consent_at`).
- Panel admin del piloto: última conexión/sync por negocio, ampliación
  **gratuita** del piloto (`/admin/pilot-extend`, sin cobro), registro de
  incidencias/soporte, autorizaciones temporales del comerciante (48 h,
  revocables) y auditoría de cada acción admin. Sin autorización vigente no
  se revisa información financiera particular.
- Ayuda en la app: enlace a WhatsApp de soporte y correo en Ajustes (y en el
  modal de cuenta), indicador discreto de movimientos sin respaldar,
  botón de instalación de la PWA cuando el celular lo ofrece, y 3 pasos
  breves (cliente → fiado → abono) en el estado vacío, sin tutoriales.

## Pendiente antes del lanzamiento comercial (no en este piloto)

- Formalización comercial, actualización del RUT y registro mercantil.
- Documentos legales formales (política de privacidad y términos completos,
  distintos del aviso breve del piloto) y revisión de la Ley 1581 de 2012.
- Contratación de pasarela de pago; mientras tanto el pago es manual por el
  panel y el piloto es gratuito (sin cobros).
- Nada de facturación electrónica, inventario, POS ni recargos en el piloto.

## Guion de onboarding (10 minutos por negocio)

1. Mensaje de invitación (`docs/pilot/whatsapp-invitacion.md`) y acuerdo: gratis (prueba ampliable sin costo para participantes del piloto) a cambio de comentarios honestos.
2. Consentimiento: el tendero lee el resumen del aviso dentro del `AuthModal` y marca la casilla; el aviso completo es `docs/pilot/aviso-privacidad-piloto.md`.
3. En su celular: abrir el enlace, **Crear negocio** (nombre del negocio, usuario, contraseña, WhatsApp opcional y casilla de privacidad).
4. Crear 2–3 clientes reales + saldo inicial del cuaderno de uno de ellos.
5. Registrar un fiado y un abono de prueba; mostrar historial y compartir por WhatsApp.
6. Instalar en pantalla de inicio (PWA) y explicar modo sin internet + PIN opcional.
7. Registrar en `docs/pilot/seguimiento.csv`: negocio, fecha, contacto, versión/fecha de consentimiento, clientes, movimientos, días de uso, dificultades, incidencias, sugerencias y si lo usó sin asistencia.
8. Ampliar gratis el acceso del participante desde el panel («Ampliar piloto gratis») y anotar en el panel cualquier incidencia que reporte.

## Qué medir (salida del piloto)

| Métrica | Meta mínima |
|---|---|
| Negocios que completan onboarding sin ayuda | ≥2 (mínimo del piloto) |
| Días de uso real | ≥4 días por negocio |
| Movimientos registrados | ≥20 por negocio en la semana |
| Incidentes de pérdida/duplicado de datos | 0 |
| Syncs con error reportado al tendero sin resolver | 0 |
| Consentimiento registrado en D1 para cada participante | 100 % |
| Pregunta «¿seguirías usándolo en vez del cuaderno?» | ≥2 «sí» |

## Rutina diaria del dueño durante el piloto

1. `bash scripts/pilot-check.sh` → todo 200.
2. Panel admin (`/admin`): negocios nuevos, última sync de cada piloto.
3. Anotar en `seguimiento.csv` cualquier falla que reporten (fecha, negocio, qué pasó).
4. Si un piloto no puede sincronizar: pedirle captura, revisar su usuario en el panel; si hace falta, restablecer contraseña (revoca sesiones) o exportar su respaldo desde la app.

## Criterios de salida / paso a venta

- Se cumplen las metas de la tabla → corregir fricciones críticas → **pre-venta**: documentos legales + rutina de pagos manuales desde el panel.
- Falla una meta de datos (pérdida/duplicado) → detener, corregir y reiniciar el piloto. Nunca vender con pérdida de datos abierta.

## Fuera del piloto

Depuración visual completa, dominio propio, Play Store, recargos, empleados, pasarela de pagos.

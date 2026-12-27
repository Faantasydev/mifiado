# 05 — Panel admin y suscripciones (Fase 3 construida; piloto Fase 4)

Panel privado, separado de la app del tendero (no se descarga en su celular). Acceso único del equipo.

**Módulos:** Dashboard (activos/prueba/vencidos/ingresos) · Negocios (buscar, estado, dispositivos, última sync) · Suscripciones (activar/suspender/renovar/re…) · Pagos (registrar Nequi/efectivo/transferencia, confirmación manual) · Soporte (diagnóstico, recuperación verificada, grants temporales) · Dispositivos (revocar sesiones) · Auditoría (toda acción admin y todo acceso a datos) · Configuración (precio $39.900, prueba 7d, gracia 3d).

**Ciclo:** `trial(7d) → active(anual) → grace(3d) → suspended →(pago confirmado)→ active`. Suspendido: consulta/exporta, no registra (efectivo al sync o al vencer autorización local ≤7 días). Nunca se borran datos por mora.

**Seguridad:** credenciales admin independientes + 2FA TOTP, sesiones cortas, autorización verificada en servidor en cada petición. La URL oculta no es seguridad.

**Piloto (Fase 4, implementado):** por negocio se ve estado, clientes, movimientos, última sync, **última conexión**, consentimiento registrado y autorizaciones de soporte activas. Acciones: pago anual manual, «Ampliar piloto gratis» (`/admin/pilot-extend`, sin cobro), suspensión (consulta/exporta, no borra) y restablecer contraseña con revocación de sesiones tras verificar identidad por WhatsApp. Además: registro y cierre de **incidencias/soporte**, lista de **autorizaciones temporales** del comerciante (48 h) y **auditoría** de cada acción. El panel no muestra saldos ni movimientos particulares de un negocio.

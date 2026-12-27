# 07 — Roadmap y pruebas

- **Fase 0 — Pilares** ✅ monorepo base, UI compartida, tokens, dominio del ledger testeado, repositorio Dexie.
- **Fase 1 — MVP local** ✅ PWA offline: clientes, fiados, abonos, saldo inicial, anulaciones, historial, buscador, deuda total, WhatsApp, Excel/PDF, respaldo JSON, PIN opcional.
- **Fase 2 — Cuenta y sync**: login sin correo, Workers+D1, cola idempotente, multi-dispositivo, conflictos, 7 días offline.
- **Fase 3 — Comercial**: suscripción anual, panel admin, pagos manuales, soporte/auditoría, recuperación WhatsApp.
- **Fase 4 — Lanzamiento suave**: pocos negocios reales. Futuro: Capacitor/Play Store, dominio, empleados, recargos (con revisión legal), pasarela.

**Criterio de terminada:** pruebas funcionales + visuales + de seguridad.

**Matriz mínima:** saldo tras fiados/abonos parciales y pago total (historial se conserva) · sobrepago rechazado · reversa deja saldo como si nada pasó · doble-toque/reintento sync = 1 solo movimiento · offline guarda en cola y sincroniza · dos dispositivos sin perder movimientos · 10.000 movimientos fluido · 320 px sin overflow · acceso cruzado entre negocios denegado · suspensión solo consulta/exporta y reactivación restaura · restaurar respaldo íntegro · sin sesión/sesión revocada sin acceso.

# 02 — Reglas financieras (ledger)

Fuente de verdad: movimientos inmutables. `saldo = Σ(saldo_inicial + fiados) − Σ(abonos) ± reversas`.

| Tipo | Efecto |
|---|---|
| `initial_balance` | + (saldo traído del cuaderno, con su fecha real) |
| `credit` | + fiado |
| `payment` | − abono |
| `reversal` | invierte el movimiento `reversal_of` (anulación) |

## Reglas
1. Montos COP enteros > 0.
2. Abono > deuda → rechazado al registrar (pedir corregir el valor). Caso multi-dispositivo al sincronizar: `04`.
3. Anular = crear `reversal` ligado al original; historial muestra ambos.
4. Saldo en cero no borra historial. Cliente con deuda no se elimina; sin deuda se archiva.
5. Límite por cliente opcional: advierte y pide confirmación.
6. Fecha efectiva retroactiva permitida; se guarda fecha de registro, dispositivo e UUID (anti-doble-toque = idempotencia).
7. **Recargos**: diseñados como movimiento `charge` separado, apagados. Activar exige revisión legal documentada (límites de usura en Colombia). Ningún agente los activa sin eso.

## Suscripción
Anual $39.900 COP · prueba 7 días · gracia 3 días · suspendido consulta/exporta sin registrar (efectivo al sincronizar o al vencer la autorización local, máx. 7 días offline) · pago confirmado manualmente en panel · nunca se borran datos por mora.

La antigüedad cuenta días desde que el saldo actual pasó de cero a positivo, por fecha efectiva. Un abono parcial conserva la antigüedad. Los movimientos anulados se excluyen también del último abono. El compromiso es una fecha por cliente, sin efecto contable. Al registrar el pago total se retira el aviso. Un abono parcial lo mantiene hasta que el tendero lo cambie o quite.

Al crear un cliente con deuda se puede registrar una fecha de compromiso opcional. Se aplican las mismas fechas permitidas que en la ficha.

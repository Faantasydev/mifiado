/** Historial / auditoría local: movimientos del ledger + eventos de actividad
 * de este equipo. Los movimientos vienen del ledger (fuente de verdad);
 * los eventos no financieros viven solo en este dispositivo. */
import { useState } from 'preact/hooks';
import { DEVICE_ID, type AuditEvent } from '../data/db';
import { effectOf, type Customer, type Transaction } from '../domain/ledger';
import { fmtCOP } from '../domain/money';
import { Button, Card, EmptyState, SearchBar } from '../ui/ui';

interface Entry {
  id: string;
  at: string;
  group: 'mov' | 'act';
  title: string;
  sub: string;
  customerId?: string;
  amountLabel?: string;
  amountKind?: 'in' | 'out';
}

const TX_LABEL: Record<Transaction['type'], string> = {
  initial_balance: 'Saldo inicial',
  credit: 'Fiado',
  payment: 'Abono',
  reversal: 'Anulación',
};

function dayLabel(iso: string): string {
  const s = new Date(iso).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function HistoryScreen(props: {
  customers: Customer[];
  txs: Transaction[];
  events: AuditEvent[];
  onBack: () => void;
  onOpenCustomer: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'todos' | 'movimientos' | 'actividad'>('todos');

  const byId = new Map(props.txs.map((t) => [t.id, t]));
  const custName = new Map(props.customers.map((c) => [c.id, c.name]));

  const entries: Entry[] = [
    ...props.txs.map((t): Entry => {
      const eff = effectOf(t, byId);
      const parts = [TX_LABEL[t.type], `Fecha: ${t.effectiveDate}`];
      if (t.description) parts.push(t.description);
      parts.push(t.deviceId === DEVICE_ID ? 'Este equipo' : 'Otro dispositivo');
      parts.push(
        t.syncError ? `Sin respaldar: ${t.syncError}` : t.syncedAt ? (t.syncedAt === 'local' ? 'Solo en este equipo' : 'Respaldado') : 'Sin respaldar',
      );
      return {
        id: t.id,
        at: t.createdAt,
        group: 'mov',
        title: custName.get(t.customerId) ?? 'Cliente',
        sub: parts.join(' · '),
        customerId: t.customerId,
        amountLabel: `${eff >= 0 ? '+' : '−'}${fmtCOP(Math.abs(eff))}`,
        amountKind: eff >= 0 ? 'out' : 'in',
      };
    }),
    ...props.events.map((e): Entry => ({
      id: e.id,
      at: e.createdAt,
      group: 'act',
      title: e.label,
      sub: [e.detail, e.deviceId === DEVICE_ID ? 'Este equipo' : 'Otro dispositivo'].filter(Boolean).join(' · '),
      customerId: e.customerId,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .filter((e) => filter === 'todos' || (filter === 'movimientos' ? e.group === 'mov' : e.group === 'act'))
    .filter((e) => {
      const q = query.trim().toLowerCase();
      return !q || `${e.title} ${e.sub}`.toLowerCase().includes(q);
    });

  let lastDay = '';

  return (
    <>
      <div class="row-between home-head">
        <h1>Historial</h1>
        <Button variant="ghost" onClick={props.onBack}>← Volver</Button>
      </div>
      <p><small>Todo lo que se ha hecho en MiFiado: movimientos de clientes y actividad de este equipo. Toca un movimiento para abrir la ficha del cliente.</small></p>
      <p><small>El historial de actividad se guarda en este equipo. Los movimientos sí se sincronizan con tu cuenta.</small></p>

      <SearchBar value={query} onInput={setQuery} placeholder="Buscar por cliente, detalle o actividad…" />
      <div class="history-tools" role="group" aria-label="Filtrar historial">
        <Button variant={filter === 'todos' ? 'primary' : 'secondary'} onClick={() => setFilter('todos')}>Todo</Button>
        <Button variant={filter === 'movimientos' ? 'primary' : 'secondary'} onClick={() => setFilter('movimientos')}>Movimientos</Button>
        <Button variant={filter === 'actividad' ? 'primary' : 'secondary'} onClick={() => setFilter('actividad')}>Actividad</Button>
      </div>

      {entries.length === 0 ? (
        <EmptyState title="Sin registros todavía">
          <p>Cuando registres fiados, abonos o cualquier movimiento en la app, aparecerá aquí.</p>
        </EmptyState>
      ) : entries.map((e) => {
        const day = dayLabel(e.at);
        const head = day !== lastDay ? day : null;
        lastDay = day;
        return (
          <>
            {head && <h3 class="history-day">{head}</h3>}
            <Card class={`history-row${e.customerId ? ' history-clickable' : ''}`}
              onClick={e.customerId ? () => props.onOpenCustomer(e.customerId!) : undefined}>
              <div class="row-between">
                <div>
                  <strong>{e.title}</strong>
                  <div><small>{e.sub}</small></div>
                </div>
                {e.amountLabel && <span class={`hist-amount hist-${e.amountKind}`}>{e.amountLabel}</span>}
              </div>
            </Card>
          </>
        );
      })}
    </>
  );
}

import { debtAge } from '../domain/debt-age';
import { activePromises, savePromise } from '../data/promises';
import { PromiseForm } from './PromiseForm';
import { CollectionMessage } from '../ui/CollectionMessage';
import { useEffect, useState } from 'preact/hooks';
import { getSetting, setSetting } from '../data/db';
import {
  addTransaction, archiveCustomer, createCustomer, listAuditEvents, listCustomers,
  allTransactions, logAudit, reverseTransaction, unsyncedCount,
} from '../data/repository';
import type { AuditEvent } from '../data/db';
import { HistoryScreen } from './HistoryScreen';
import { exportBackup, exportExcel, importBackup, statementText } from '../data/export';
import {
  balanceOf, canReverse, isReversed, overLimitWarning, paymentError,
  type Customer, type Transaction,
} from '../domain/ledger';
import { orderCustomersByDebt, type DebtOrder } from '../domain/customer-order';
import { digitsToAmount, fmtCOP, todayISO } from '../domain/money';
import { getToken, getUsername, grantSupportAccess, isReadOnlyOffline, logout, subscriptionStatus, syncNow } from '../sync/sync';
import { SUPPORT_WHATSAPP_URL } from '../domain/privacy';
import { Button, Card, EmptyState, Field, Modal, SearchBar, Toast } from '../ui/ui';

type Screen = 'inicio' | 'historial' | 'ajustes';
type TxKind = 'credit' | 'payment';

function MoneyInput(props: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const display = props.value ? '$ ' + Number(digitsToAmount(props.value)).toLocaleString('es-CO') : '';
  return (
    <input
      inputMode="numeric"
      placeholder={props.placeholder ?? '0'}
      value={display}
      onInput={(e) => props.onChange((e.target as HTMLInputElement).value.replace(/[^0-9]/g, '').slice(0, 12))}
    />
  );
}

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function App() {
  const [dates, setDates] = useState(new Map<string, string>());
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const refresh = () => setToday(todayISO());
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  const [screen, setScreen] = useState<Screen>('inicio');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [query, setQuery] = useState('');
  const [newCustomerId, setNewCustomerId] = useState<string | null>(null);
  useEffect(() => {
    if (!newCustomerId) return;
    document.getElementById('customer-' + newCustomerId)?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    const timer = window.setTimeout(() => setNewCustomerId(null), 1000);
    return () => clearTimeout(timer);
  }, [newCustomerId]);
  const [debtOrder, setDebtOrder] = useState<DebtOrder>('highest');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [business, setBusiness] = useState('Mi Negocio');
  const [pending, setPending] = useState(0);
  const [pinHash, setPinHash] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState(false);
  const [subStatus, setSubStatus] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  async function reload() {
    setCustomers(await listCustomers());
    const movements = await allTransactions();
    setTxs(movements);
    setDates(await activePromises(movements));
    setEvents(await listAuditEvents());
    setPending(await unsyncedCount());
    setBusiness((await getSetting('businessName')) ?? 'Mi Negocio');
    const hash = await getSetting('pinHash');
    setPinHash(hash);
    setUsername(getUsername());
    const offlineRO = await isReadOnlyOffline();
    let suspended = false;
    if (getToken()) {
      const st = await subscriptionStatus().catch(() => null);
      setSubStatus(st);
      suspended = st === 'suspended';
    }
    setReadOnly(offlineRO || suspended);
    if (!hash) setUnlocked(true);
  }
  useEffect(() => {
    void (async () => {
      await reload();
      if (getToken()) {
        try { await syncNow(); await reload(); setSubStatus(await subscriptionStatus()); }
        catch { /* sin conexión: se trabaja local */ }
      }
    })();
  }, []);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  const active = customers.filter((c) => !c.archivedAt);
  const due = active.filter(c => (dates.get(c.id) ?? '9999') <= today);
  const filtered = orderCustomersByDebt(
    active.filter((c) => c.name.toLowerCase().includes(query.toLowerCase())), txs, debtOrder,
  );
  const totalDebt = active.reduce((s, c) => s + Math.max(0, balanceOf(c.id, txs)), 0);
  const selected = customers.find((c) => c.id === selectedId) ?? null;

  if (!unlocked && pinHash) {
    return <PinLock onUnlock={() => setUnlocked(true)} onError={(m) => notify(m)} toast={toast} />;
  }

  return (
    <main class="merchant-shell">
      {screen === 'inicio' && (
        <>
          <div class="row-between home-head">
            <h1>{business}</h1>
            <span class="home-head-actions">
              <Button variant="ghost" onClick={() => setScreen('historial')}>Historial</Button>
              <Button variant="ghost" onClick={() => setScreen('ajustes')}>⚙ Ajustes</Button>
            </span>
          </div>
          <div class="hero home-hero">
            <div>
              <div class="label">Total por cobrar</div>
              <div class="amount">{fmtCOP(totalDebt)}</div>
              <small style={{ color: '#dcfce7' }}>
                {active.filter((c) => balanceOf(c.id, txs) > 0).length} clientes con deuda
              </small>
            </div>
            <Button variant="secondary" onClick={() => setShowCustomerForm(true)}>+ Nuevo cliente</Button>
          </div>
          {readOnly && <div class="warn-box">{subStatus === 'suspended' ? 'Suscripción suspendida: puedes consultar y exportar tus datos, pero no registrar movimientos. Habla con soporte para reactivar.' : 'Llevas más de 7 días sin sincronizar: modo solo lectura. Conéctate para seguir registrando.'}</div>}
          {due.length > 0 && <div class="warn-box">
            <strong>Compromisos de hoy y vencidos</strong> · {due.map(c => c.name).join(', ')}
          </div>}
          <SearchBar value={query} onInput={setQuery} />
          <div class="row-between customer-list-head">
            <h3>Clientes</h3>
            <label class="customer-order">Ordenar por deuda
              <select value={debtOrder} onChange={(e) => setDebtOrder((e.target as HTMLSelectElement).value as DebtOrder)}>
                <option value="highest">Mayor a menor</option>
                <option value="lowest">Menor a mayor</option>
              </select>
            </label>
          </div>
          {filtered.length === 0 ? (
            <EmptyState title={query ? 'Sin resultados para tu búsqueda' : 'Todavía no hay clientes'}>
              {!query && <p>Crea tu primer cliente y anota su deuda del cuaderno.</p>}
              <Button onClick={() => setShowCustomerForm(true)}>+ Nuevo cliente</Button>
            </EmptyState>
          ) : (
            <div class="customer-grid">
              {filtered.map((c) => (
                <CustomerRow key={c.id} customer={c} isNew={c.id === newCustomerId} date={dates.get(c.id)} today={today} txs={txs} onClick={() => setSelectedId(c.id)} />
              ))}
            </div>
          )}
          {pending > 0 && (
            <p class="sync-note sync-note-bottom">● {pending} {pending === 1 ? 'movimiento' : 'movimientos'} sin respaldar</p>
          )}
        </>
      )}

      {screen === 'historial' && (
        <HistoryScreen
          customers={customers}
          txs={txs}
          events={events}
          onBack={() => setScreen('inicio')}
          onOpenCustomer={(id) => setSelectedId(id)}
        />
      )}

      {screen === 'ajustes' && (
        <SettingsScreen
          business={business}
          pending={pending}
          hasPin={!!pinHash}
          onSaveBusiness={async (name) => { await setSetting('businessName', name); await reload(); notify('Nombre actualizado'); }}
          onSetPin={async (pin) => { await setSetting('pinHash', await sha256(pin)); await logAudit('pin_set', 'PIN de bloqueo activado'); await reload(); notify('PIN activado'); }}
          onClearPin={async () => { await setSetting('pinHash', ''); setPinHash(null); await logAudit('pin_removed', 'PIN de bloqueo desactivado'); notify('PIN desactivado'); }}
          onExportExcel={() => exportExcel(customers, txs)}
          onExportBackup={() => void exportBackup()}
          onImport={async (f) => { await importBackup(f); await reload(); notify('Respaldo restaurado'); }}
          onPrint={() => window.print()}
          username={username}
          readOnly={readOnly}
          subStatus={subStatus}
          onOpenAuth={() => { try { sessionStorage.setItem('mifiado-open-auth', '1'); } catch { /* sin storage */ } window.location.assign('/'); }}
          onSyncNow={async () => {
            try { const r = await syncNow(); await reload(); setSubStatus(await subscriptionStatus()); notify(`Sincronizado: ${r.pushed} subidos, ${r.pulled} recibidos${r.rejected ? `, ${r.rejected} por corregir` : ''}`); }
            catch (e) { notify('No se pudo sincronizar: ' + (e as Error).message); }
          }}
          onLogout={async () => { await logout(); await reload(); notify('Sesión cerrada'); }}
          onMessage={notify}
          onBack={() => setScreen('inicio')}
        />
      )}

      {showCustomerForm && (
        <Modal title="Nuevo cliente y su deuda" onClose={() => setShowCustomerForm(false)}>
          <CustomerForm
              onClose={() => setShowCustomerForm(false)}
              onSave={async (input) => {
                if (readOnly) return notify('Modo solo lectura: sincroniza para crear clientes');
                const customer = await createCustomer(input);
                if (input.promiseDate) await savePromise(customer.id, input.promiseDate);
                setQuery('');
                await reload();
                setNewCustomerId(customer.id);
                setShowCustomerForm(false);
                notify('Cliente registrado');
              }}
          />
        </Modal>
      )}

      {selected && (
        <CustomerDetail
          business={business}
          customer={selected}
          today={today}
          date={dates.get(selected.id) ?? ''}
          onPromise={async date => {
            if (readOnly) throw new Error('Modo solo lectura. Sincroniza para guardar.');
            await savePromise(selected.id, date);
            setDates(await activePromises(txs));
            notify(date ? 'Compromiso guardado' : 'Compromiso retirado');
          }}
          txs={txs}
          onClose={() => setSelectedId(null)}
          onSaveTx={async (input) => {
            if (readOnly) { notify('Modo solo lectura: sincroniza para registrar movimientos'); return false; }
            await addTransaction(input);
            await reload();
            notify(input.type === 'payment' ? 'Abono registrado' : 'Fiado registrado');
            return true;
          }}
          onError={notify}
          onReverse={async (t) => {
            if (!confirm(`¿Anular este movimiento de ${fmtCOP(t.amount)}? Se conserva en el historial.`)) return;
            await reverseTransaction(t);
            await reload();
            notify('Movimiento anulado');
          }}
          onArchive={async () => {
            try { await archiveCustomer(selected.id); setSelectedId(null); await reload(); notify('Cliente archivado'); }
            catch (e) { notify((e as Error).message); }
          }}
        />
      )}

      {toast && <Toast message={toast} />}

      {/* Hoja imprimible para el PDF (botón en Ajustes) */}
      <div class="print-sheet">
        <h1>{business} — Deudas y movimientos</h1>
        <p>Generado el {new Date().toLocaleDateString('es-CO')}</p>
        {active.map((c) => (
          <div key={c.id}>
            <h3>{c.name} — Saldo: {fmtCOP(balanceOf(c.id, txs))}</h3>
            {txs.filter((t) => t.customerId === c.id).map((t) => (
              <p key={t.id}>{t.effectiveDate} · {t.type} · {fmtCOP(t.amount)} · {t.description ?? ''}</p>
            ))}
          </div>
        ))}
      </div>
    </main>
  );
}

function shortDate(date: string) {
  return date.split('-').reverse().join('/');
}

function ageLabel(days: number) {
  return days === 0 ? 'Debe desde hoy' : days === 1 ? 'Debe desde ayer' : `Debe hace ${days} días`;
}

function CustomerRow(props: { isNew: boolean; date?: string; today: string; customer: Customer; txs: Transaction[]; onClick: () => void }) {
  const mine = props.txs.filter(t => t.customerId === props.customer.id);
  const balance = balanceOf(props.customer.id, mine);
  const age = debtAge(mine, props.today);
  return (
    <div id={'customer-' + props.customer.id}>
    <Card class={props.isNew ? 'customer-new' : undefined} onClick={props.onClick}>
      <div class="row-between">
        <div>
          <strong>{props.customer.name}</strong>
          <div><small>{balance > 0 ? ageLabel(age.days) : 'Al día'}</small></div>
        </div>
        <span class={`balance${balance === 0 ? ' zero' : ''}`}>{fmtCOP(balance)}</span>
      </div>
      {props.date && <small class="promise-note">{props.date === props.today ? 'Pago prometido para hoy' :
        props.date < props.today ? 'Compromiso vencido el ' + shortDate(props.date) : 'Pago previsto el ' + shortDate(props.date)}</small>}
    </Card>
    </div>
  );
}

function PinLock(props: { onUnlock: () => void; onError: (m: string) => void; toast: string | null }) {
  const [pin, setPin] = useState('');
  return (
    <main class="pin-wrap">
      <h1>MiFiado</h1>
      <Field label="Ingresa tu PIN">
        <input type="password" inputMode="numeric" maxLength={6} value={pin}
          onInput={(e) => setPin((e.target as HTMLInputElement).value.replace(/[^0-9]/g, ''))} />
      </Field>
      <Button block onClick={async () => {
        const saved = await getSetting('pinHash');
        if (saved && (await sha256(pin)) === saved) props.onUnlock();
        else props.onError('PIN incorrecto');
      }}>Entrar</Button>
      {props.toast && <Toast message={props.toast} />}
    </main>
  );
}

function CustomerDetail(props: {
  business: string;
  customer: Customer;
  txs: Transaction[];
  onClose: () => void;
  onSaveTx: (input: { customerId: string; type: TxKind; amount: number; description?: string; effectiveDate: string }) => Promise<boolean>;
  onError: (m: string) => void;
  onReverse: (t: Transaction) => void;
  date: string;
  today: string;
  onPromise: (date: string) => Promise<void>;
  onArchive: () => void;
}) {
  const { customer, txs } = props;
  // El alta de movimiento se muestra dentro de este mismo modal (sin popup sobre popup).
  const [txKind, setTxKind] = useState<TxKind | null>(null);
  const balance = balanceOf(customer.id, txs);
  const mine = txs.filter((t) => t.customerId === customer.id)
    .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || b.createdAt.localeCompare(a.createdAt));
  const age = debtAge(mine, props.today);

  return (
    <Modal title={customer.name} onClose={props.onClose}>
      <div class="detail-layout">
      <div class="detail-side">
      <p>Saldo pendiente</p>
      <h1 style={{ marginTop: 0 }}>{fmtCOP(balance)}</h1>
      {customer.creditLimit ? <small>Límite de fiado: {fmtCOP(customer.creditLimit)}</small> : <small>Sin límite establecido</small>}
      <div><small>{age.lastPayment ? 'Último abono el ' + shortDate(age.lastPayment) : 'Sin abonos registrados'}</small></div>
      {/* Un solo botón: el formulario siguiente ya trae el selector Fiado/Abono. */}
      <div style={{ marginTop: 16 }}>
        <Button block onClick={() => { if (!txKind) setTxKind('credit'); }}>+ Registrar movimiento</Button>
      </div>
      {balance > 0 && <PromiseForm key={props.date} date={props.date} today={props.today} onSave={props.onPromise} />}
      <CollectionMessage key={balance} business={props.business} customer={customer} balance={balance}
        statement={statementText(props.business, customer, txs)} />
      </div>

      <div class="detail-history">
      {txKind ? (
        <>
          <TxForm
            customer={customer}
            kind={txKind}
            txs={txs}
            onClose={() => setTxKind(null)}
            onSave={async (input) => { if (await props.onSaveTx(input)) setTxKind(null); }}
            onError={props.onError}
          />
        </>
      ) : (
        <>
      <h3>Movimientos</h3>
      {mine.length === 0 ? <p><small>Sin movimientos todavía.</small></p> : mine.map((t) => {
        const reversed = isReversed(t, txs);
        const label = t.type === 'payment' ? 'Abono' : t.type === 'reversal' ? 'Anulación' : t.type === 'initial_balance' ? 'Saldo inicial' : 'Fiado';
        return (
          <div class="tx-row" key={t.id}>
            <div class={reversed ? 'reversed' : ''}>
              <div>{label} · {fmtCOP(t.amount)}{reversed && <span class="reversal-tag">anulado</span>}</div>
              <div class="tx-desc">{t.effectiveDate}{t.description ? ` · ${t.description}` : ''}</div>
              {t.syncError && <div class="tx-desc" style={{ color: '#dc2626' }}>⚠ Sin respaldar: {t.syncError}</div>}
            </div>
            {canReverse(t, txs) && (
              <Button variant="ghost" onClick={() => props.onReverse(t)}>Anular</Button>
            )}
          </div>
        );
      })}
        </>
      )}
      </div>

      <div class="detail-options">
      <h3>Opciones</h3>
      <Button variant="danger" block onClick={props.onArchive}>Archivar cliente</Button>
      <p><small>Un cliente con deuda no se puede archivar. Anulado = movimiento de reversa en el historial.</small></p>
      </div>
      </div>
    </Modal>
  );
}

function CustomerForm(props: {
  onClose: () => void;
  onSave: (input: {
    name: string; phone?: string; creditLimit?: number; customerDataConsent?: boolean;
    promiseDate?: string;
    initialDebts: Array<{ amount: number; description?: string; date?: string }>;
  }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [promiseDate, setPromiseDate] = useState('');
  const [phone, setPhone] = useState('');
  // Fase 4: solo se guarda el teléfono del cliente si el tendero registra su autorización.
  const [phoneConsent, setPhoneConsent] = useState(false);
  const [limit, setLimit] = useState('');
  // Alta rápida de deudas del cuaderno: una fila por deuda (monto + detalle + fecha).
  const [debts, setDebts] = useState<Array<{ amount: string; description: string; date: string }>>([
    { amount: '', description: '', date: todayISO() },
  ]);
  const setDebt = (i: number, field: 'amount' | 'description' | 'date', value: string) =>
    setDebts((old) => old.map((d, j) => (j === i ? { ...d, [field]: value } : d)));
  const totalDebt = debts.reduce((sum, d) => sum + digitsToAmount(d.amount), 0);

  return (
    <div class="customer-form">
      <form onSubmit={(e) => {
        e.preventDefault();
        void props.onSave({
          name,
          promiseDate: totalDebt > 0 ? promiseDate || undefined : undefined,
          phone: phone || undefined,
          customerDataConsent: phoneConsent,
          creditLimit: digitsToAmount(limit) || undefined,
          initialDebts: debts
            .map((d) => ({ amount: digitsToAmount(d.amount), description: d.description.trim() || undefined, date: d.date }))
            .filter((d) => d.amount > 0),
        });
      }}>
        <Field label="Nombre o apodo *">
          <input required autoFocus value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} placeholder="Don Pedro, María…" />
        </Field>

        {name.trim() && (
          <>
            {debts.map((d, i) => (
              <div key={i}>
                <Field label={i === 0 ? '¿Cuánto debe?' : `Deuda ${i + 1}`}>
                  <MoneyInput value={d.amount} onChange={(v) => setDebt(i, 'amount', v)} placeholder="0" />
                </Field>
                {digitsToAmount(d.amount) > 0 && (
                  <details class="form-disclosure">
                    <summary>Detalle y fecha de la deuda</summary>
                    <Field label="Detalle">
                      <input value={d.description} onInput={(e) => setDebt(i, 'description', e.currentTarget.value)} placeholder="Mercado, gaseosas…" />
                    </Field>
                    <Field label="Fecha de la deuda">
                      <input type="date" value={d.date} max={todayISO()} onInput={(e) => setDebt(i, 'date', e.currentTarget.value)} />
                    </Field>
                  </details>
                )}
                {debts.length > 1 && (
                  <Button variant="ghost" onClick={() => setDebts((old) => old.filter((_, j) => j !== i))}>Quitar esta deuda</Button>
                )}
              </div>
            ))}
            {totalDebt > 0 && (
              <>
                <Field label="Compromiso de pago">
                  <input type="date" min={todayISO()} value={promiseDate}
                    onInput={(e) => setPromiseDate(e.currentTarget.value)} />
                </Field>
                {debts.length > 1 && <p><small>Deuda total <strong>{fmtCOP(totalDebt)}</strong></small></p>}
                <Button variant="ghost" onClick={() => setDebts((old) => [...old, { amount: '', description: '', date: todayISO() }])}>
                  + Agregar otra deuda
                </Button>
              </>
            )}
            <details class="form-disclosure">
              <summary>WhatsApp y límite de fiado</summary>
              <Field label="WhatsApp">
                <input inputMode="tel" value={phone} onInput={(e) => setPhone(e.currentTarget.value)} placeholder="300 123 4567" />
              </Field>
              {phone.trim() && (
                <label class="check-row">
                  <input type="checkbox" checked={phoneConsent} onChange={(e) => setPhoneConsent(e.currentTarget.checked)} />
                  <span>Mi cliente me autorizó a guardar su teléfono para compartirle su estado de cuenta. *</span>
                </label>
              )}
              <Field label="Límite de fiado">
                <MoneyInput value={limit} onChange={setLimit} />
              </Field>
            </details>
          </>
        )}
        <div class="stack form-actions">
          <Button type="submit" block disabled={!name.trim() || (!!phone.trim() && !phoneConsent)}>Guardar cliente</Button>
          <Button variant="secondary" block onClick={props.onClose}>Cancelar</Button>
        </div>
      </form>
    </div>
  );
}

function TxForm(props: {
  customer: Customer;
  kind: TxKind;
  txs: Transaction[];
  onClose: () => void;
  onSave: (input: { customerId: string; type: TxKind; amount: number; description?: string; effectiveDate: string }) => Promise<void>;
  onError: (m: string) => void;
}) {
  const [kind, setKind] = useState<TxKind>(props.kind);
  const [amountStr, setAmountStr] = useState('');
  const [desc, setDesc] = useState('');
  const [date, setDate] = useState(todayISO());
  const [confirmOverLimit, setConfirmOverLimit] = useState(false);
  const amount = digitsToAmount(amountStr);
  const balance = balanceOf(props.customer.id, props.txs);
  const newBalance = kind === 'credit' ? balance + amount : balance - amount;
  const limitWarn = kind === 'credit' ? overLimitWarning(props.customer, newBalance) : null;
  const payErr = kind === 'payment' ? paymentError(amount, balance) : null;

  // Se renderiza dentro del modal de la ficha (sin modal propio encima).
  return (
    <>
      <h2 style={{ margin: '0 0 16px' }}>{kind === 'credit' ? 'Nuevo fiado' : 'Recibir abono'}</h2>
      <form onSubmit={async (e) => {
        e.preventDefault();
        if (kind === 'payment' && payErr) return props.onError(payErr);
        if (limitWarn && !confirmOverLimit) return setConfirmOverLimit(true);
        try {
          await props.onSave({ customerId: props.customer.id, type: kind, amount, description: desc || undefined, effectiveDate: date });
        } catch (err) { props.onError((err as Error).message); }
      }}>
        <Field label="Tipo">
          <select value={kind} onChange={(e) => setKind((e.target as HTMLSelectElement).value as TxKind)}>
            <option value="credit">Fiado</option>
            <option value="payment">Abono</option>
          </select>
        </Field>
        <Field label="Valor *">
          <MoneyInput value={amountStr} onChange={setAmountStr} />
        </Field>
        <Field label="Descripción">
          <input value={desc} onInput={(e) => setDesc((e.target as HTMLInputElement).value)} placeholder="Mercado, gaseosas…" />
        </Field>
        <Field label="Fecha">
          <input type="date" value={date} onInput={(e) => setDate((e.target as HTMLInputElement).value)} />
        </Field>
        {kind === 'payment' && payErr && amount > 0 && <div class="warn-box">{payErr}</div>}
        {limitWarn && <div class="warn-box">{limitWarn}</div>}
        {amount > 0 && !payErr && (
          <p><small>Saldo después de guardar: <strong>{fmtCOP(newBalance)}</strong></small></p>
        )}
        <div class="stack">
          <Button type="submit" block disabled={amount <= 0 || (kind === 'payment' && !!payErr)}>
            {limitWarn && !confirmOverLimit ? 'Registrar de todas formas' : 'Guardar'}
          </Button>
          <Button variant="secondary" block onClick={props.onClose}>Cancelar</Button>
        </div>
      </form>
    </>
  );
}

function SettingsScreen(props: {
  business: string;
  pending: number;
  hasPin: boolean;
  onSaveBusiness: (name: string) => Promise<void>;
  onSetPin: (pin: string) => Promise<void>;
  onClearPin: () => Promise<void>;
  onExportExcel: () => void;
  onExportBackup: () => void;
  onImport: (f: File) => Promise<void>;
  onPrint: () => void;
  username: string | null;
  readOnly: boolean;
  subStatus: string | null;
  onOpenAuth: () => void;
  onSyncNow: () => Promise<void>;
  onLogout: () => Promise<void>;
  onMessage: (m: string) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState(props.business);
  const [pin, setPin] = useState('');
  // PWA (Fase 4): botón de instalación solo si el celular lo ofrece.
  const [installPrompt, setInstallPrompt] = useState<{ prompt: () => Promise<void> } | null>(null);
  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallPrompt(e as unknown as { prompt: () => Promise<void> }); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);
  useEffect(() => setName(props.business), [props.business]);
  return (
    <>
      <div class="row-between home-head">
        <h1>Ajustes</h1>
        <Button variant="ghost" onClick={props.onBack}>← Volver</Button>
      </div>
      <div class="settings-layout">
        <Card class="settings-section settings-negocio">
          <h2>Negocio</h2>
          <Field label="Nombre del negocio">
            <input value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          </Field>
          <div class="card-actions">
            <Button block onClick={() => void props.onSaveBusiness(name.trim() || 'Mi Negocio')}>Guardar nombre</Button>
          </div>
        </Card>

        <Card class="settings-section settings-cuenta">
          <h2>Cuenta y sincronización</h2>
          {props.username ? (
            <>
              <p><small>Usuario: <strong>{props.username}</strong>{props.subStatus ? ` · Suscripción: ${props.subStatus}` : ''}</small></p>
              {props.readOnly && <div class="warn-box">Más de 7 días sin sincronizar: solo lectura hasta conectarte.</div>}
            </>
          ) : (
            <p><small>Modo local en este equipo. Crea una cuenta gratis para respaldar y usar varios celulares.</small></p>
          )}
          {/* Sin selector de servidor para el tendero: la app usa siempre la API
              publicada (DEFAULT_API en src/sync/sync.ts). Ver CHANGELOG 2026-12-25. */}
          {props.username ? (
            <div class="stack card-actions">
              <Button variant="secondary" block onClick={async () => {
                const purpose = prompt('¿Para qué autorizas que soporte revise tu información?');
                if (!purpose?.trim()) return;
                try { await grantSupportAccess(purpose.trim()); props.onMessage('Autorización registrada por 48 horas. Solo úsala si tú la pediste.'); }
                catch (e) { props.onMessage('No se pudo registrar la autorización: ' + (e as Error).message); }
              }}>Autorizar revisión de soporte</Button>
              <Button block onClick={() => void props.onSyncNow()}>Sincronizar ahora</Button>
              <Button variant="danger" block onClick={() => void props.onLogout()}>Cerrar sesión</Button>
            </div>
          ) : (
            <div class="card-actions">
              <Button block onClick={props.onOpenAuth}>Entrar / Crear cuenta</Button>
            </div>
          )}
        </Card>

        <Card class="settings-section settings-ayuda">
          <h2>¿Necesitas ayuda?</h2>
          <p><small>En el piloto te atendemos por WhatsApp. Si un movimiento no sincroniza, no borres nada: escríbenos y lo revisamos.</small></p>
          <div class="stack card-actions">
            <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noreferrer"><Button variant="secondary" block>Soporte por WhatsApp</Button></a>
            {installPrompt && (
              <Button variant="secondary" block onClick={async () => { await installPrompt.prompt(); setInstallPrompt(null); }}>
                Instalar MiFiado en este celular
              </Button>
            )}
          </div>
        </Card>

        <details class="card settings-acc settings-seguridad">
          <summary>
            <span>Seguridad · PIN de bloqueo</span>
            <span class="acc-state">{props.hasPin ? 'Activo' : 'Inactivo'}</span>
          </summary>
          <p><small>Protege la app si alguien toma el celular. El PIN bloquea la interfaz; no cifra los datos del navegador.</small></p>
          {props.hasPin ? (
            <Button variant="danger" block onClick={() => void props.onClearPin()}>Quitar PIN</Button>
          ) : (
            <>
              <Field label="PIN de 4 a 6 dígitos">
                <input type="password" inputMode="numeric" maxLength={6} minLength={4} value={pin}
                  onInput={(e) => setPin((e.target as HTMLInputElement).value.replace(/[^0-9]/g, ''))} />
              </Field>
              <Button block disabled={pin.length < 4} onClick={() => void props.onSetPin(pin)}>Activar PIN</Button>
            </>
          )}
        </details>

        <details class="card settings-acc settings-respaldo">
          <summary>
            <span>Datos y respaldo</span>
            <span class="acc-state">Respaldo local en este equipo</span>
          </summary>
          <p><small>{props.pending} movimientos sin respaldar en la nube. {props.username ? 'Cuando haya conexión se sincronizarán automáticamente.' : 'Crea una cuenta gratis para respaldarlos en la nube y usarlos en varios celulares; mientras tanto guarda respaldos.'}</small></p>
          <div class="backup-actions">
            <Button variant="secondary" block onClick={props.onExportExcel}>Descargar Excel</Button>
            <Button variant="secondary" block onClick={props.onPrint}>Imprimir / guardar PDF</Button>
            <Button variant="secondary" block onClick={props.onExportBackup}>Descargar respaldo completo</Button>
            <label class="btn btn-secondary btn-block" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              Restaurar respaldo
              <input type="file" accept="application/json" style={{ display: 'none' }}
                onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) void props.onImport(f); }} />
            </label>
          </div>
        </details>
      </div>
    </>
  );
}


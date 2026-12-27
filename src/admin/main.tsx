/** Panel privado MiFiado (Fase 3): pagos, suspensión y recuperación.
 * Página separada de la app del tendero; la seguridad real está en el
 * servidor (token admin emitido por /admin/login), no en ocultar esta URL. */
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '../styles/tokens.css';
import './admin.css';
import { Button, Card, Field, EmptyState } from '../ui/ui';

const API = 'https://mifiado-api.ryanknight0926.workers.dev';

interface Business {
  id: string; name: string; username: string; status: string;
  trialEndsAt: string; periodEndsAt: string | null; customers: number; lastSync: string | null;
  transactions?: number; lastConnection?: string | null;
  consentAt?: string | null; consentVersion?: string | null; activeGrants?: number;
}

interface Ticket {
  id: string; businessId: string | null; businessName: string | null;
  category: string; title: string; detail: string; status: string; createdAt: string;
}

interface AuditRow {
  id: string; actor: string; businessName: string | null; action: string; detail: string | null; createdAt: string;
}

interface Grant {
  id: string; businessId: string; businessName: string; purpose: string;
  grantedAt: string; expiresAt: string; revokedAt: string | null;
}

async function api(path: string, init?: RequestInit, token?: string) {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Error ${res.status}`);
  return data as Record<string, unknown>;
}

function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('mifiado-admin-token'));
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [auditRows, setAuditRows] = useState<AuditRow[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [ticketBiz, setTicketBiz] = useState('');
  const [ticketCategory, setTicketCategory] = useState('sync');
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketDetail, setTicketDetail] = useState('');

  async function load(t: string) {
    const data = await api('/admin/businesses', undefined, t);
    setBusinesses((data.businesses as Business[]) ?? []);
    const [tk, au, gr] = await Promise.all([
      api('/admin/support-tickets', undefined, t).catch(() => ({}) as Record<string, unknown>),
      api('/admin/audit', undefined, t).catch(() => ({}) as Record<string, unknown>),
      api('/admin/support-grants', undefined, t).catch(() => ({}) as Record<string, unknown>),
    ]);
    setTickets((tk.tickets as Ticket[]) ?? []);
    setAuditRows((au.audit as AuditRow[]) ?? []);
    setGrants((gr.grants as Grant[]) ?? []);
  }
  useEffect(() => { if (token) void load(token).catch((e) => setError((e as Error).message)); }, [token]);

  const wrap = async (fn: () => Promise<void>) => {
    setError(null); setMsg(null);
    try { await fn(); if (token) await load(token); }
    catch (e) { setError((e as Error).message); }
  };

  if (!token) {
    return (
      <main>
        <div class="pin-wrap admin-login-card">
          <h1>MiFiado Admin</h1>
          <p><small>Acceso privado del equipo. No es para tenderos.</small></p>
          <form onSubmit={(e) => {
            e.preventDefault();
            void wrap(async () => {
              const data = await api('/admin/login', { method: 'POST', body: JSON.stringify({ username: user, password: pass }) });
              const t = String(data.token);
              localStorage.setItem('mifiado-admin-token', t);
              setToken(t);
            });
          }}>
            <Field label="Usuario admin"><input required value={user} onInput={(e) => setUser((e.target as HTMLInputElement).value)} /></Field>
            <Field label="Contraseña"><input required type="password" value={pass} onInput={(e) => setPass((e.target as HTMLInputElement).value)} /></Field>
            {error && <div class="warn-box">{error}</div>}
            <Button type="submit" block>Entrar al panel</Button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main class="admin-shell">
      <div class="admin-head">
        <h1>MiFiado Admin</h1>
        <Button variant="ghost" onClick={() => { localStorage.removeItem('mifiado-admin-token'); setToken(null); }}>Salir</Button>
      </div>
      {error && <div class="warn-box">{error}</div>}
      {msg && <div class="warn-box" style={{ background: '#f0fdf4', color: '#14532d' }}>{msg}</div>}
      <p><small>{businesses.length} negocios registrados</small></p>
      <div class="admin-stats">
        <Card class="admin-stat"><small>Negocios</small><strong>{businesses.length}</strong></Card>
        <Card class="admin-stat"><small>Activos</small><strong>{businesses.filter((b) => b.status === 'active').length}</strong></Card>
        <Card class="admin-stat"><small>En prueba</small><strong>{businesses.filter((b) => b.status === 'trial').length}</strong></Card>
        <Card class="admin-stat"><small>Suspendidos</small><strong>{businesses.filter((b) => b.status === 'suspended').length}</strong></Card>
      </div>
      {businesses.length === 0 ? (
        <EmptyState title="Sin negocios todavía" />
      ) : (
        <div class="business-grid">
          {businesses.map((b) => (
            <Card key={b.id} class="business-card">
          <div class="row-between">
            <div>
              <strong>{b.name}</strong>
              <div><small>@{b.username} · {b.customers} clientes · {b.transactions ?? 0} movimientos · última sync: {b.lastSync ?? 'nunca'} · última conexión: {b.lastConnection ?? 'nunca'}</small></div>
              <div><small>Consentimiento: {b.consentAt ? `sí · ${b.consentVersion ?? ''} · ${b.consentAt}` : 'sin registro'} · Autorizaciones soporte activas: {b.activeGrants ?? 0}</small></div>
            </div>
            <span class={`status-chip status-${b.status}`}>{b.status}</span>
          </div>
          <div class="admin-actions">
            <Button variant="secondary" block onClick={() => void wrap(async () => {
              const days = Number(prompt('Días gratis de piloto a ampliar:', '30') ?? 30);
              if (!days || days < 1) return;
              if (!confirm(`Ampliar gratis ${days} días el piloto de ${b.name}? Sin cobro.`)) return;
              await api('/admin/pilot-extend', { method: 'POST', body: JSON.stringify({ businessId: b.id, days }) }, token);
              setMsg(`Piloto de ${b.name} ampliado gratis por ${days} días.`);
            })}>Ampliar piloto gratis</Button>
            <Button variant="secondary" block onClick={() => void wrap(async () => {
              const method = prompt('Método de pago:', 'Nequi') ?? 'Nequi';
              const amount = Number(prompt('Monto COP del pago anual:', '39900') ?? 39900);
              if (!confirm(`Registrar pago de $${amount.toLocaleString('es-CO')} (${method}) y activar 365 días para ${b.name}?`)) return;
              await api('/admin/payments', { method: 'POST', body: JSON.stringify({ businessId: b.id, amountCop: amount, method, days: 365 }) }, token);
              setMsg(`Pago registrado para ${b.name}: servicio activo.`);
            })}>Registrar pago anual</Button>
            <div class="row2">
            <Button variant="danger" onClick={() => void wrap(async () => {
              if (!confirm(`¿Suspender a ${b.name}? Podrá consultar/exportar, no registrar movimientos.`)) return;
              await api('/admin/suspend', { method: 'POST', body: JSON.stringify({ businessId: b.id }) }, token);
              setMsg(`${b.name} suspendido.`);
            })}>Suspender servicio</Button>
            <Button variant="ghost" block onClick={() => void wrap(async () => {
              const np = prompt(`Nueva contraseña para @${b.username} (se revocan sus sesiones actuales):`);
              if (!np || np.length < 6) { setMsg('La contraseña debe tener mínimo 6 caracteres.'); return; }
              await api('/admin/reset-password', { method: 'POST', body: JSON.stringify({ username: b.username, newPassword: np }) }, token);
              setMsg(`Contraseña de @${b.username} restablecida. Entrégasela por WhatsApp tras verificar identidad.`);
            })}>Restablecer contraseña</Button>
            </div>
          </div>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <h2>Soporte e incidencias</h2>
        <p><small>Registra lo que reporte un comerciante por WhatsApp. Sin autorización vigente del negocio no se revisa su información financiera.</small></p>
        <form onSubmit={(e) => {
          e.preventDefault();
          void wrap(async () => {
            await api('/admin/support-tickets', {
              method: 'POST',
              body: JSON.stringify({ businessId: ticketBiz || undefined, category: ticketCategory, title: ticketTitle, detail: ticketDetail }),
            }, token);
            setTicketTitle(''); setTicketDetail('');
            setMsg('Incidencia registrada.');
          });
        }}>
          <Field label="Negocio">
            <select value={ticketBiz} onChange={(e) => setTicketBiz((e.target as HTMLSelectElement).value)}>
              <option value="">Sin negocio asignado</option>
              {businesses.map((b) => <option key={b.id} value={b.id}>{b.name} · @{b.username}</option>)}
            </select>
          </Field>
          <Field label="Categoría">
            <select value={ticketCategory} onChange={(e) => setTicketCategory((e.target as HTMLSelectElement).value)}>
              <option value="sync">Sincronización</option>
              <option value="datos">Datos / movimientos</option>
              <option value="cuenta">Cuenta / contraseña</option>
              <option value="acceso">Acceso / PWA</option>
              <option value="otro">Otro</option>
            </select>
          </Field>
          <Field label="Título *">
            <input required value={ticketTitle} onInput={(e) => setTicketTitle((e.target as HTMLInputElement).value)} placeholder="No sincroniza desde ayer" />
          </Field>
          <Field label="Detalle *">
            <input required value={ticketDetail} onInput={(e) => setTicketDetail((e.target as HTMLInputElement).value)} placeholder="Qué pasó, cuándo y qué vio en pantalla" />
          </Field>
          <Button type="submit" block>Registrar incidencia</Button>
        </form>
        {tickets.length === 0 ? <p><small>Sin incidencias registradas.</small></p> : tickets.map((t) => (
          <div class="row-between" key={t.id}>
            <div>
              <strong>{t.title}</strong>
              <div><small>{t.businessName ?? 'Sin negocio'} · {t.category} · {t.status} · {t.createdAt} — {t.detail}</small></div>
            </div>
            {t.status !== 'resuelta' && (
              <Button variant="secondary" onClick={() => void wrap(async () => {
                await api('/admin/support-tickets/update', { method: 'POST', body: JSON.stringify({ id: t.id, status: 'resuelta' }) }, token);
                setMsg(`Incidencia «${t.title}» marcada resuelta.`);
              })}>Marcar resuelta</Button>
            )}
          </div>
        ))}
      </Card>

      <Card>
        <h2>Autorizaciones de acceso para soporte</h2>
        <p><small>Las concede el comerciante desde su cuenta y tienen vencimiento. Solo con una vigente se puede revisar su información.</small></p>
        {grants.length === 0 ? <p><small>Sin autorizaciones registradas.</small></p> : grants.map((g) => (
          <p key={g.id}><small><strong>{g.businessName}</strong> · vigente hasta {g.expiresAt}{g.revokedAt ? ` · revocada ${g.revokedAt}` : ''} — {g.purpose}</small></p>
        ))}
      </Card>

      <Card>
        <h2>Auditoría</h2>
        {auditRows.length === 0 ? <p><small>Sin acciones administrativas registradas.</small></p> : auditRows.map((a) => (
          <p key={a.id}><small>{a.createdAt} · <strong>{a.action}</strong> · {a.actor}{a.businessName ? ` · ${a.businessName}` : ''}{a.detail ? ` — ${a.detail}` : ''}</small></p>
        ))}
      </Card>
    </main>
  );
}

render(<App />, document.getElementById('app')!);

import('virtual:pwa-register')
  .then(({ registerSW }) => registerSW({ immediate: true, onNeedRefresh: () => location.reload() }))
  .catch(() => {});

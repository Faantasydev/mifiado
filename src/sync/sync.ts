/**
 * Fase 2: sesión y sincronización offline-first (docs/04).
 * - Push: clientes sin syncedAt + movimientos sin syncedAt ni syncError.
 * - Par local anulado (original rechazado + su reversa): se marca 'local', no sube.
 * - Pull: incremental por synced_at/updated_at del servidor.
 */
import { db, getSetting, setSetting } from '../data/db';
import type { Customer, Transaction } from '../domain/ledger';
import { logAudit } from '../data/repository';

export const DEFAULT_API = 'https://mifiado-api.ryanknight0926.workers.dev';

export async function apiBase(): Promise<string> {
  return (await getSetting('apiBase')) ?? DEFAULT_API;
}

export const getToken = () => localStorage.getItem('mifiado-token');
export const getUsername = () => localStorage.getItem('mifiado-username');

async function api(path: string, init?: RequestInit) {
  const base = await apiBase();
  const token = getToken();
  const res = await fetch(base.replace(/\/$/, '') + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(String(data.error ?? `Error ${res.status}`));
  return data;
}

export async function register(
  businessName: string, username: string, password: string, phone?: string,
  /** Fase 4: aceptación expresa del aviso de privacidad vigente. */
  consent?: { privacyAccepted: boolean; privacyVersion: string },
) {
  const data = await api('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      businessName, username, password, phone,
      privacyAccepted: consent?.privacyAccepted ?? false,
      privacyVersion: consent?.privacyVersion,
    }),
  });
  localStorage.setItem('mifiado-token', String(data.token));
  localStorage.setItem('mifiado-username', String(data.username));
  await setSetting('businessName', String(data.businessName ?? businessName));
  await logAudit('account_created', 'Cuenta creada', `Usuario ${String(data.username)}`);
  return data;
}

export async function login(username: string, password: string) {
  const data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
  localStorage.setItem('mifiado-token', String(data.token));
  localStorage.setItem('mifiado-username', String(data.username));
  await logAudit('session_login', 'Sesión iniciada', `Usuario ${String(data.username)}`);
  return data;
}

export async function logout() {
  const hadSession = !!getToken();
  try { await api('/auth/logout', { method: 'POST' }); } catch { /* offline: se limpia igual */ }
  if (hadSession) await logAudit('session_logout', 'Sesión cerrada').catch(() => {});
  localStorage.removeItem('mifiado-token');
  localStorage.removeItem('mifiado-username');
}

/** Marca localmente el par original+reversa que nunca llegó al servidor. */
async function settleLocalCancelledPairs(txs: Transaction[]) {
  const byId = new Map(txs.map((t) => [t.id, t]));
  for (const t of txs) {
    if (t.type !== 'reversal' || !t.reversalOf || t.syncedAt) continue;
    const orig = byId.get(t.reversalOf);
    if (orig && !orig.syncedAt) {
      await db.transactions.update(orig.id, { syncedAt: 'local', syncError: undefined });
      await db.transactions.update(t.id, { syncedAt: 'local' });
    }
  }
}

export interface SyncResult { pushed: number; pulled: number; rejected: number }

export async function syncNow(): Promise<SyncResult> {
  if (!getToken()) throw new Error('Sin sesión');
  let txs = await db.transactions.toArray();
  await settleLocalCancelledPairs(txs);
  txs = await db.transactions.toArray();

  const customers = (await db.customers.toArray()).filter((c) => !c.syncedAt);
  const pending = txs.filter((t) => !t.syncedAt && !t.syncError);

  const pushRes = await api('/sync/push', {
    method: 'POST',
    body: JSON.stringify({ customers, transactions: pending }),
  }) as { serverTime: string; decisions: Array<{ id: string; accepted: boolean; reason?: string }>; subscriptionStatus?: string; customersSynced?: boolean };

  const now = String(pushRes.serverTime);
  for (const d of pushRes.decisions) {
    if (d.accepted) await db.transactions.update(d.id, { syncedAt: now, syncError: undefined });
    else await db.transactions.update(d.id, { syncError: d.reason ?? 'Rechazado por el servidor' });
  }
  if (pushRes.customersSynced !== false) for (const c of customers) await db.customers.update(c.id, { syncedAt: now });

  const since = (await getSetting('lastPullAt')) ?? '1970-01-01T00:00:00.000Z';
  const pull = await api(`/sync/pull?since=${encodeURIComponent(since)}`) as {
    serverTime: string;
    customers: Array<Record<string, unknown>>;
    transactions: Array<Record<string, unknown>>;
  };
  let pulled = 0;
  if (pull.customers.length) {
    await db.customers.bulkPut(pull.customers.map((r) => ({
      id: String(r.id), name: String(r.name), phone: (r.phone as string) ?? undefined,
      creditLimit: (r.credit_limit as number) ?? undefined, archivedAt: (r.archived_at as string) ?? null,
      createdAt: String(r.created_at ?? ''), version: Number(r.version ?? 1),
      updatedAt: String(r.updated_at ?? ''), syncedAt: String(r.synced_at ?? now),
      dataConsentAt: (r.data_consent_at as string) ?? null,
    }) as Customer));
    pulled += pull.customers.length;
  }
  if (pull.transactions.length) {
    await db.transactions.bulkPut(pull.transactions.map((r) => ({
      id: String(r.id), customerId: String(r.customer_id), type: r.type,
      amount: Number(r.amount_cop), description: (r.description as string) ?? undefined,
      reversalOf: (r.reversal_of as string) ?? undefined, effectiveDate: String(r.effective_date),
      createdAt: String(r.recorded_at), deviceId: String(r.device_id ?? ''), syncedAt: String(r.synced_at),
    }) as Transaction));
    pulled += pull.transactions.length;
  }
  await setSetting('lastPullAt', String(pull.serverTime));
  await setSetting('lastSyncAt', String(pull.serverTime));
  return {
    pushed: pushRes.decisions.filter((d) => d.accepted).length,
    pulled,
    rejected: pushRes.decisions.filter((d) => !d.accepted).length,
  };
}

/** Regla: máx. 7 días sin sincronizar → solo lectura (docs/04). */
export async function isReadOnlyOffline(): Promise<boolean> {
  if (!getToken()) return false;
  const last = await getSetting('lastSyncAt');
  if (!last) return false;
  return Date.now() - new Date(last).getTime() > 7 * 24 * 3600 * 1000;
}

/** Fase 4: el comerciante autoriza por tiempo limitado que soporte revise su información. */
export async function grantSupportAccess(purpose: string) {
  const res = await api('/support/grant', { method: 'POST', body: JSON.stringify({ purpose, hours: 48 }) });
  await logAudit('support_granted', 'Autorización de soporte registrada', purpose);
  return res;
}

export async function subscriptionStatus(): Promise<string | null> {
  if (!getToken()) return null;
  try { return String((await api('/me')).subscriptionStatus ?? null); } catch { return null; }
}

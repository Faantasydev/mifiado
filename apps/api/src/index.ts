/**
 * MiFiado API — Cloudflare Worker + D1 (Fase 2).
 * Auth: PBKDF2 + token opaco por dispositivo (hash en BD).
 * Sync: push idempotente + pull incremental. Ver docs/04.
 */
import {
  hasValidPrivacyConsent, hashPassword, pilotExtensionEndsAt, PRIVACY_VERSION,
  randomToken, sha256Hex, subscriptionStatus, uuid,
  validatePush, validateUsername, type PushTx,
} from './logic';

interface Env { DB: D1Database; ADMIN_USERNAME?: string; ADMIN_PASSWORD?: string }

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization,Content-Type',
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...CORS } });

interface Session {
  userId: string; businessId: string; username: string;
}

async function getSession(req: Request, env: Env): Promise<Session | null> {
  const header = req.headers.get('Authorization') ?? '';
  const token = header.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT s.user_id AS userId, s.business_id AS businessId, u.username
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.revoked_at IS NULL`,
  ).bind(hash).first<Session>();
  return row;
}

/** Auditoría admin (Fase 4): toda acción del panel queda registrada. */
async function audit(env: Env, actor: string, businessId: string | null, action: string, detail?: string): Promise<void> {
  await env.DB.prepare('INSERT INTO audit_log (id, actor, business_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(uuid(), actor, businessId, action, detail ?? null, new Date().toISOString()).run();
}

/** Marca la última conexión de la sesión (para el panel: última conexión/sync). */
async function touchSession(req: Request, env: Env): Promise<void> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return;
  await env.DB.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
    .bind(new Date().toISOString(), await sha256Hex(token)).run();
}

async function issueSession(env: Env, userId: string, businessId: string): Promise<string> {
  const token = randomToken();
  const now = new Date().toISOString();
  await env.DB.prepare(
    'INSERT INTO sessions (id, user_id, business_id, token_hash, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).bind(uuid(), userId, businessId, await sha256Hex(token), now, now).run();
  return token;
}


interface SubRow { trial_ends_at: string; period_ends_at: string | null; grace_ends_at: string | null }

async function getSub(env: Env, businessId: string): Promise<SubRow | null> {
  return env.DB.prepare('SELECT trial_ends_at, period_ends_at, grace_ends_at FROM subscriptions WHERE business_id = ?')
    .bind(businessId).first<SubRow>();
}

async function statusOf(env: Env, businessId: string): Promise<string> {
  const sub = await getSub(env, businessId);
  if (!sub) return 'suspended';
  return subscriptionStatus(
    { trialEndsAt: sub.trial_ends_at, periodEndsAt: sub.period_ends_at, graceEndsAt: sub.grace_ends_at },
    new Date(),
  );
}

/** Límite simple de intentos: máx. 10 por usuario en 15 minutos (tabla login_attempts). */
async function rateLimited(env: Env, key: string): Promise<boolean> {
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE username = ? AND attempted_at > ?')
    .bind(key, since).first<{ n: number }>();
  return (row?.n ?? 0) >= 10;
}

async function recordAttempt(env: Env, key: string): Promise<void> {
  await env.DB.prepare('INSERT INTO login_attempts (username, attempted_at) VALUES (?, ?)')
    .bind(key, new Date().toISOString()).run();
}

async function getAdminSession(req: Request, env: Env): Promise<boolean> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return false;
  const row = await env.DB.prepare('SELECT expires_at FROM admin_sessions WHERE token_hash = ? AND revoked_at IS NULL')
    .bind(await sha256Hex(token)).first<{ expires_at: string }>();
  return !!row && new Date(row.expires_at).getTime() > Date.now();
}

/* ---------------- Admin (Fase 3) ---------------- */

async function handleAdminLogin(req: Request, env: Env) {
  const body = (await req.json()) as { username?: string; password?: string };
  const key = `admin:${body.username ?? ''}`;
  if (await rateLimited(env, key)) return json({ error: 'Demasiados intentos. Espera 15 minutos.' }, 429);
  const expectedUser = env.ADMIN_USERNAME ?? 'admin';
  const okUser = body.username === expectedUser;
  const okPass = !!env.ADMIN_PASSWORD && body.password != null &&
    (await sha256Hex(body.password)) === (await sha256Hex(env.ADMIN_PASSWORD));
  await recordAttempt(env, key);
  if (!okUser || !okPass) return json({ error: 'Usuario o contraseña incorrectos' }, 401);
  const token = randomToken();
  const now = new Date();
  await env.DB.prepare('INSERT INTO admin_sessions (id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(uuid(), await sha256Hex(token), now.toISOString(), new Date(now.getTime() + 12 * 3600 * 1000).toISOString()).run();
  return json({ token });
}

async function handleAdminBusinesses(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT b.id, b.name, b.created_at AS createdAt, u.username,
       s.trial_ends_at AS trialEndsAt, s.period_ends_at AS periodEndsAt, s.grace_ends_at AS graceEndsAt,
       (SELECT COUNT(*) FROM customers c WHERE c.business_id = b.id) AS customers,
       (SELECT COUNT(*) FROM transactions t WHERE t.business_id = b.id) AS transactions,
       (SELECT MAX(t.synced_at) FROM transactions t WHERE t.business_id = b.id) AS lastSync,
       (SELECT MAX(s.last_seen_at) FROM sessions s WHERE s.business_id = b.id) AS lastConnection,
       (SELECT MAX(c.accepted_at) FROM consents c WHERE c.business_id = b.id) AS consentAt,
       (SELECT c.privacy_version FROM consents c WHERE c.business_id = b.id ORDER BY c.accepted_at DESC LIMIT 1) AS consentVersion,
       (SELECT COUNT(*) FROM support_grants g WHERE g.business_id = b.id AND g.revoked_at IS NULL AND g.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) AS activeGrants
     FROM businesses b
     LEFT JOIN users u ON u.business_id = b.id AND u.role = 'owner'
     LEFT JOIN subscriptions s ON s.business_id = b.id
     ORDER BY b.created_at DESC`,
  ).all<Record<string, unknown>>();
  const withStatus = results.map((r) => ({
    ...r,
    status: subscriptionStatus(
      { trialEndsAt: String(r.trialEndsAt ?? ''), periodEndsAt: (r.periodEndsAt as string) ?? null, graceEndsAt: (r.graceEndsAt as string) ?? null },
      new Date(),
    ),
  }));
  return json({ businesses: withStatus });
}

async function handleAdminPayment(req: Request, env: Env) {
  const body = (await req.json()) as { businessId?: string; amountCop?: number; method?: string; days?: number };
  if (!body.businessId || !body.amountCop) return json({ error: 'Faltan datos del pago' }, 400);
  const days = body.days ?? 365;
  const sub = await getSub(env, body.businessId);
  if (!sub) return json({ error: 'Negocio sin suscripción' }, 404);
  const now = new Date();
  const bases = [now.getTime(), new Date(sub.trial_ends_at).getTime()];
  if (sub.period_ends_at) bases.push(new Date(sub.period_ends_at).getTime());
  const base = Math.max(...bases);
  const start = new Date(Math.max(base, now.getTime()));
  const periodEnds = new Date(start.getTime() + days * 24 * 3600 * 1000);
  const graceEnds = new Date(periodEnds.getTime() + 3 * 24 * 3600 * 1000);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO payments (id, business_id, amount_cop, method, days, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(uuid(), body.businessId, body.amountCop, body.method ?? 'manual', days, now.toISOString()),
    env.DB.prepare('UPDATE subscriptions SET status = ?, period_ends_at = ?, grace_ends_at = ? WHERE business_id = ?')
      .bind('active', periodEnds.toISOString(), graceEnds.toISOString(), body.businessId),
  ]);
  await audit(env, 'admin', body.businessId, 'pago_manual', `$${body.amountCop} COP (${body.method ?? 'manual'}), ${days} días`);
  return json({ ok: true, periodEndsAt: periodEnds.toISOString(), status: 'active' });
}

async function handleAdminSuspend(req: Request, env: Env) {
  const body = (await req.json()) as { businessId?: string };
  if (!body.businessId) return json({ error: 'Falta businessId' }, 400);
  const past = new Date(Date.now() - 1000).toISOString();
  await env.DB.prepare('UPDATE subscriptions SET status = ?, trial_ends_at = ?, period_ends_at = NULL, grace_ends_at = NULL WHERE business_id = ?')
    .bind('suspended', past, body.businessId).run();
  await audit(env, 'admin', body.businessId, 'suspension');
  return json({ ok: true, status: 'suspended' });
}

async function handleAdminResetPassword(req: Request, env: Env) {
  const body = (await req.json()) as { username?: string; newPassword?: string };
  const username = body.username ? validateUsername(body.username) : null;
  if (!username || !body.newPassword || body.newPassword.length < 6)
    return json({ error: 'Usuario o contraseña inválidos (mín. 6)' }, 400);
  const salt = randomToken().slice(0, 32);
  const hash = await hashPassword(body.newPassword, salt);
  const res = await env.DB.prepare('UPDATE users SET password_hash = ?, salt = ? WHERE username = ?')
    .bind(hash, salt, username).run();
  if (!res.meta?.changes) return json({ error: 'Usuario no encontrado' }, 404);
  // Revoca sesiones del usuario: deberá entrar con la contraseña nueva.
  await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = (SELECT id FROM users WHERE username = ?)')
    .bind(new Date().toISOString(), username).run();
  const biz = await env.DB.prepare('SELECT business_id FROM users WHERE username = ?').bind(username).first<{ business_id: string }>();
  await audit(env, 'admin', biz?.business_id ?? null, 'reset_password', username);
  return json({ ok: true });
}

/** Piloto (Fase 4): amplía gratis el acceso de un participante. Sin cobro,
 *  sin tocar las reglas comerciales; deja fila en payments con monto 0 y auditoría. */
async function handleAdminPilotExtend(req: Request, env: Env) {
  const body = (await req.json()) as { businessId?: string; days?: number };
  if (!body.businessId) return json({ error: 'Falta businessId' }, 400);
  const sub = await getSub(env, body.businessId);
  if (!sub) return json({ error: 'Negocio sin suscripción' }, 404);
  const days = body.days ?? 30;
  const now = new Date();
  const endsAt = pilotExtensionEndsAt(sub.trial_ends_at, days, now);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO payments (id, business_id, amount_cop, method, days, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(uuid(), body.businessId, 0, 'piloto-gratuito', days, now.toISOString()),
    env.DB.prepare('UPDATE subscriptions SET status = ?, trial_ends_at = ? WHERE business_id = ?')
      .bind('trial', endsAt, body.businessId),
  ]);
  await audit(env, 'admin', body.businessId, 'pilot_extend', `${days} días gratis hasta ${endsAt}`);
  return json({ ok: true, trialEndsAt: endsAt, status: 'trial' });
}

const TICKET_CATEGORIES = ['sync', 'datos', 'cuenta', 'acceso', 'otro'];
const TICKET_STATUSES = ['abierta', 'en_revision', 'resuelta'];

async function handleCreateTicket(businessId: string | null, body: { category?: string; title?: string; detail?: string }, actor: string, env: Env) {
  const title = body.title?.trim();
  const detail = body.detail?.trim();
  if (!title || !detail) return json({ error: 'Faltan título y detalle de la incidencia' }, 400);
  const category = TICKET_CATEGORIES.includes(body.category ?? '') ? (body.category as string) : 'otro';
  const now = new Date().toISOString();
  const id = uuid();
  await env.DB.prepare('INSERT INTO support_tickets (id, business_id, category, title, detail, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, businessId, category, title.slice(0, 200), detail.slice(0, 2000), 'abierta', now, now).run();
  await audit(env, actor, businessId, 'support_ticket', `${category}: ${title.slice(0, 80)}`);
  return json({ ok: true, id }, 201);
}

async function handleAdminTickets(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT t.id, t.business_id AS businessId, b.name AS businessName, t.category, t.title, t.detail,
            t.status, t.created_at AS createdAt, t.updated_at AS updatedAt
       FROM support_tickets t LEFT JOIN businesses b ON b.id = t.business_id
      ORDER BY t.created_at DESC LIMIT 100`,
  ).all();
  return json({ tickets: results });
}

async function handleAdminTicketUpdate(req: Request, env: Env) {
  const body = (await req.json()) as { id?: string; status?: string };
  if (!body.id || !TICKET_STATUSES.includes(body.status ?? '')) return json({ error: 'Faltan id o estado válido' }, 400);
  const res = await env.DB.prepare('UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?')
    .bind(body.status, new Date().toISOString(), body.id).run();
  if (!res.meta?.changes) return json({ error: 'Incidencia no encontrada' }, 404);
  const biz = await env.DB.prepare('SELECT business_id FROM support_tickets WHERE id = ?').bind(body.id).first<{ business_id: string | null }>();
  await audit(env, 'admin', biz?.business_id ?? null, 'support_ticket_update', `${body.id} -> ${body.status}`);
  return json({ ok: true });
}

async function handleAdminAudit(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT a.id, a.actor, a.business_id AS businessId, b.name AS businessName, a.action, a.detail, a.created_at AS createdAt
       FROM audit_log a LEFT JOIN businesses b ON b.id = a.business_id
      ORDER BY a.created_at DESC LIMIT 100`,
  ).all();
  return json({ audit: results });
}

async function handleAdminGrants(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT g.id, g.business_id AS businessId, b.name AS businessName, g.purpose,
            g.granted_at AS grantedAt, g.expires_at AS expiresAt, g.revoked_at AS revokedAt
       FROM support_grants g JOIN businesses b ON b.id = g.business_id
      ORDER BY g.granted_at DESC LIMIT 100`,
  ).all();
  return json({ grants: results });
}

async function handleRegister(req: Request, env: Env) {
  const body = (await req.json()) as { businessName?: string; username?: string; password?: string; phone?: string; privacyAccepted?: unknown; privacyVersion?: unknown };
  // Piloto (Fase 4): sin aceptación expresa de la versión vigente no hay cuenta.
  if (!hasValidPrivacyConsent(body)) return json({ error: `Debes aceptar el aviso de privacidad vigente (${PRIVACY_VERSION}) para crear la cuenta.` }, 400);
  const username = body.username ? validateUsername(body.username) : null;
  if (!body.businessName?.trim()) return json({ error: 'Falta el nombre del negocio' }, 400);
  if (!username) return json({ error: 'Usuario inválido' }, 400);
  if (!body.password || body.password.length < 6) return json({ error: 'La contraseña debe tener mínimo 6 caracteres' }, 400);

  const existing = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first();
  if (existing) return json({ error: 'Ese usuario ya existe. Elige otro.' }, 409);

  const now = new Date();
  const businessId = uuid();
  const userId = uuid();
  const salt = randomToken().slice(0, 32);
  const passwordHash = await hashPassword(body.password, salt);
  const trialEnds = new Date(now.getTime() + 7 * 24 * 3600 * 1000).toISOString();

  await env.DB.batch([
    env.DB.prepare('INSERT INTO businesses (id, name, phone, created_at) VALUES (?, ?, ?, ?)')
      .bind(businessId, body.businessName.trim(), body.phone?.trim() || null, now.toISOString()),
    env.DB.prepare('INSERT INTO users (id, business_id, username, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(userId, businessId, username, passwordHash, salt, now.toISOString()),
    env.DB.prepare('INSERT INTO subscriptions (business_id, status, trial_ends_at) VALUES (?, ?, ?)')
      .bind(businessId, 'trial', trialEnds),
    env.DB.prepare('INSERT INTO consents (id, business_id, user_id, privacy_version, accepted_at) VALUES (?, ?, ?, ?, ?)')
      .bind(uuid(), businessId, userId, PRIVACY_VERSION, now.toISOString()),
  ]);
  const token = await issueSession(env, userId, businessId);
  return json({ token, username, businessName: body.businessName.trim() }, 201);
}

async function handleLogin(req: Request, env: Env) {
  const body = (await req.json()) as { username?: string; password?: string };
  const username = body.username ? validateUsername(body.username) : null;
  if (!username || !body.password) return json({ error: 'Faltan credenciales' }, 400);
  if (await rateLimited(env, username)) return json({ error: 'Demasiados intentos. Espera 15 minutos.' }, 429);
  await recordAttempt(env, username);
  const user = await env.DB.prepare('SELECT id, business_id, password_hash, salt FROM users WHERE username = ?')
    .bind(username)
    .first<{ id: string; business_id: string; password_hash: string; salt: string }>();
  if (!user) return json({ error: 'Usuario o contraseña incorrectos' }, 401);
  const hash = await hashPassword(body.password, user.salt);
  if (hash !== user.password_hash) return json({ error: 'Usuario o contraseña incorrectos' }, 401);
  const token = await issueSession(env, user.id, user.business_id);
  return json({ token, username });
}

interface TxRow {
  id: string; customer_id: string; type: PushTx['type']; amount_cop: number;
  reversal_of: string | null;
}
const toPushTx = (r: TxRow): PushTx => ({
  id: r.id, customerId: r.customer_id, type: r.type, amount: r.amount_cop,
  reversalOf: r.reversal_of, createdAt: '', // el orden por lote lo maneja el cliente; en servidor solo importa el efecto
});

async function serverLedger(env: Env, businessId: string) {
  const { results } = await env.DB.prepare(
    'SELECT id, customer_id, type, amount_cop, reversal_of FROM transactions WHERE business_id = ?',
  ).bind(businessId).all<TxRow>();
  const byId = new Map(results.map((r) => [r.id, toPushTx(r)]));
  const balances = new Map<string, number>();
  // Efecto simple sin reversas-encadenadas: reversa usa el tipo del original.
  for (const r of results) {
    const sign = r.type === 'credit' || r.type === 'initial_balance' ? 1 : r.type === 'payment' ? -1 : 0;
    if (r.type === 'reversal') {
      const orig = byId.get(r.reversal_of ?? '');
      const origSign = orig ? (orig.type === 'payment' ? -1 : 1) : 0;
      balances.set(r.customer_id, (balances.get(r.customer_id) ?? 0) - origSign * r.amount_cop);
    } else {
      balances.set(r.customer_id, (balances.get(r.customer_id) ?? 0) + sign * r.amount_cop);
    }
  }
  return { results, balances };
}

async function handlePush(req: Request, env: Env, session: Session) {
  const body = (await req.json()) as {
    customers?: Array<Record<string, unknown>>;
    transactions?: Array<Record<string, unknown>>;
  };
  const now = new Date().toISOString();
  const statements: D1PreparedStatement[] = [];
  const subStatus = await statusOf(env, session.businessId);
  if (subStatus === 'suspended') {
    const decisions = (body.transactions ?? []).map((t) => ({
      id: String(t.id), accepted: false,
      reason: 'Suscripción suspendida: solo puedes consultar y exportar tus datos',
    }));
    return json({ serverTime: now, decisions, subscriptionStatus: 'suspended', customersSynced: false });
  }

  for (const c of body.customers ?? []) {
    statements.push(env.DB.prepare(
      `INSERT INTO customers (id, business_id, name, phone, credit_limit, archived_at, version, updated_at, synced_at, data_consent_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name=excluded.name, phone=excluded.phone,
         credit_limit=excluded.credit_limit, archived_at=excluded.archived_at,
         version=excluded.version, updated_at=excluded.updated_at, synced_at=excluded.synced_at,
         data_consent_at=excluded.data_consent_at
       WHERE customers.business_id = excluded.business_id`,
    ).bind(
      c.id, session.businessId, String(c.name ?? ''), (c.phone as string) ?? null,
      (c.creditLimit as number) ?? null, (c.archivedAt as string) ?? null,
      Number(c.version ?? 1), String(c.updatedAt ?? now), now,
      (c.dataConsentAt as string) ?? null,
    ));
  }

  const batch: PushTx[] = (body.transactions ?? []).map((t) => ({
    id: String(t.id), customerId: String(t.customerId), type: t.type as PushTx['type'],
    amount: Number(t.amount), reversalOf: (t.reversalOf as string) ?? null,
    createdAt: String(t.createdAt ?? now),
  }));
  const { results, balances } = await serverLedger(env, session.businessId);
  const decisions = validatePush(batch, results.map(toPushTx), balances);
  const decisionById = new Map(decisions.map((d) => [d.id, d]));

  for (const t of body.transactions ?? []) {
    const d = decisionById.get(String(t.id));
    if (!d?.accepted || d.duplicate) continue;
    statements.push(env.DB.prepare(
      `INSERT INTO transactions (id, business_id, customer_id, type, amount_cop, description,
         reversal_of, effective_date, recorded_at, device_id, synced_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      t.id, session.businessId, t.customerId, t.type, Number(t.amount),
      (t.description as string) ?? null, (t.reversalOf as string) ?? null,
      t.effectiveDate, t.createdAt, (t.deviceId as string) ?? null, now,
    ));
  }
  if (statements.length) await env.DB.batch(statements);
  return json({ serverTime: now, decisions, subscriptionStatus: subStatus, customersSynced: true });
}

async function handlePull(req: Request, env: Env, session: Session) {
  const since = new URL(req.url).searchParams.get('since') ?? '1970-01-01T00:00:00.000Z';
  const { results: customers } = await env.DB.prepare(
    'SELECT * FROM customers WHERE business_id = ? AND updated_at > ?',
  ).bind(session.businessId, since).all();
  const { results: transactions } = await env.DB.prepare(
    'SELECT * FROM transactions WHERE business_id = ? AND synced_at > ?',
  ).bind(session.businessId, since).all();
  return json({ serverTime: new Date().toISOString(), customers, transactions });
}

/** Piloto: el comerciante autoriza por tiempo limitado que soporte revise su
 *  información (p. ej. para diagnosticar una sync). Queda en auditoría; el
 *  panel lista el negocio con `activeGrants` y no expone datos financieros. */
async function handleSupportGrant(req: Request, env: Env, session: Session) {
  const body = (await req.json()) as { purpose?: string; hours?: number };
  const purpose = body.purpose?.trim();
  if (!purpose) return json({ error: 'Indica el motivo de la autorización' }, 400);
  const hours = Number.isFinite(body.hours) ? Math.min(168, Math.max(1, Math.trunc(body.hours as number))) : 48;
  const now = new Date();
  const id = uuid();
  await env.DB.prepare('INSERT INTO support_grants (id, business_id, granted_by_user_id, purpose, granted_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, session.businessId, session.userId, purpose.slice(0, 300), now.toISOString(), new Date(now.getTime() + hours * 3600 * 1000).toISOString()).run();
  await audit(env, session.username, session.businessId, 'support_grant', purpose.slice(0, 120));
  return json({ ok: true, id, expiresAt: new Date(now.getTime() + hours * 3600 * 1000).toISOString() }, 201);
}

async function handleSupportGrantRevoke(req: Request, env: Env, session: Session) {
  const body = (await req.json()) as { id?: string };
  if (!body.id) return json({ error: 'Falta el id de la autorización' }, 400);
  const res = await env.DB.prepare('UPDATE support_grants SET revoked_at = ? WHERE id = ? AND business_id = ? AND revoked_at IS NULL')
    .bind(new Date().toISOString(), body.id, session.businessId).run();
  if (!res.meta?.changes) return json({ error: 'Autorización no encontrada o ya revocada' }, 404);
  await audit(env, session.username, session.businessId, 'support_grant_revoke', body.id);
  return json({ ok: true });
}

async function handleMe(env: Env, session: Session) {
  const business = await env.DB.prepare('SELECT id, name FROM businesses WHERE id = ?')
    .bind(session.businessId).first<{ id: string; name: string }>();
  const sub = await env.DB.prepare(
    'SELECT trial_ends_at, period_ends_at, grace_ends_at FROM subscriptions WHERE business_id = ?',
  ).bind(session.businessId).first<{ trial_ends_at: string; period_ends_at: string | null; grace_ends_at: string | null }>();
  const status = sub
    ? subscriptionStatus({ trialEndsAt: sub.trial_ends_at, periodEndsAt: sub.period_ends_at, graceEndsAt: sub.grace_ends_at }, new Date())
    : 'suspended';
  return json({ business, username: session.username, subscriptionStatus: status });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/' ) return json({ ok: true, app: 'mifiado-api', phase: 2 });
      if (url.pathname === '/auth/register' && req.method === 'POST') return await handleRegister(req, env);
      if (url.pathname === '/auth/login' && req.method === 'POST') return await handleLogin(req, env);
      if (url.pathname === '/admin/login' && req.method === 'POST') return await handleAdminLogin(req, env);
      if (url.pathname.startsWith('/admin/')) {
        if (!(await getAdminSession(req, env))) return json({ error: 'Sesión admin inválida o expirada' }, 401);
        if (url.pathname === '/admin/businesses') return await handleAdminBusinesses(env);
        if (url.pathname === '/admin/payments' && req.method === 'POST') return await handleAdminPayment(req, env);
        if (url.pathname === '/admin/pilot-extend' && req.method === 'POST') return await handleAdminPilotExtend(req, env);
        if (url.pathname === '/admin/suspend' && req.method === 'POST') return await handleAdminSuspend(req, env);
        if (url.pathname === '/admin/reset-password' && req.method === 'POST') return await handleAdminResetPassword(req, env);
        if (url.pathname === '/admin/support-tickets' && req.method === 'POST') {
          const body = (await req.json()) as { businessId?: string; category?: string; title?: string; detail?: string };
          return await handleCreateTicket(body.businessId ?? null, body, 'admin', env);
        }
        if (url.pathname === '/admin/support-tickets') return await handleAdminTickets(env);
        if (url.pathname === '/admin/support-tickets/update' && req.method === 'POST') return await handleAdminTicketUpdate(req, env);
        if (url.pathname === '/admin/audit') return await handleAdminAudit(env);
        if (url.pathname === '/admin/support-grants') return await handleAdminGrants(env);
        return json({ error: 'Ruta admin no encontrada' }, 404);
      }

      const session = await getSession(req, env);
      if (!session) return json({ error: 'Sesión inválida o expirada' }, 401);

      if (url.pathname === '/me') { await touchSession(req, env); return await handleMe(env, session); }
      if (url.pathname === '/sync/push' && req.method === 'POST') { await touchSession(req, env); return await handlePush(req, env, session); }
      if (url.pathname === '/sync/pull') { await touchSession(req, env); return await handlePull(req, env, session); }
      if (url.pathname === '/support/tickets' && req.method === 'POST') return await handleCreateTicket(session.businessId, await req.json(), session.username, env);
      if (url.pathname === '/support/grant' && req.method === 'POST') return await handleSupportGrant(req, env, session);
      if (url.pathname === '/support/grant/revoke' && req.method === 'POST') return await handleSupportGrantRevoke(req, env, session);
      if (url.pathname === '/auth/logout' && req.method === 'POST') {
        const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
        await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?')
          .bind(new Date().toISOString(), await sha256Hex(token)).run();
        return json({ ok: true });
      }
      return json({ error: 'Ruta no encontrada' }, 404);
    } catch (e) {
      return json({ error: (e as Error).message ?? 'Error interno' }, 500);
    }
  },
};

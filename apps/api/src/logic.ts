/** Lógica pura del servidor (testeable sin D1): hashes y validación de sync. */

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const PBKDF2_ITERATIONS = 100_000;

export async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const uuid = (): string => crypto.randomUUID();

/* ---------------- Piloto (Fase 4): consentimiento y extensión gratuita ---------------- */

/** Versión vigente del aviso de privacidad del piloto. Debe coincidir con
 *  `PRIVACY_VERSION` en `src/domain/privacy.ts` (cliente). */
export const PRIVACY_VERSION = 'piloto-2026-12-25-v1';

/** true solo si el registro acepta expresamente la versión vigente del aviso. */
export function hasValidPrivacyConsent(body: { privacyAccepted?: unknown; privacyVersion?: unknown }): boolean {
  return body.privacyAccepted === true && body.privacyVersion === PRIVACY_VERSION;
}

/** Nueva fecha de fin de la prueba tras una extensión gratuita del piloto.
 *  Parte de la fecha vigente si aún no vence; si ya venció, desde hoy.
 *  `days` se acota a 1–90 para que un error no deje una cuenta abierta sin fin. */
export function pilotExtensionEndsAt(currentEndsAt: string, days: number, now: Date): string {
  const safeDays = Number.isFinite(days) ? Math.min(90, Math.max(1, Math.trunc(days))) : 30;
  const current = new Date(currentEndsAt).getTime();
  const base = Number.isFinite(current) && current > now.getTime() ? current : now.getTime();
  return new Date(base + safeDays * 24 * 3600 * 1000).toISOString();
}

/** Devuelve el usuario normalizado o null si no cumple el formato. */
export function validateUsername(u: string): string | null {
  const v = u.trim().toLowerCase();
  return /^[a-z0-9_.-]{3,32}$/.test(v) ? v : null;
}

/* ---------------- Validación de push (sync) ---------------- */

export interface PushTx {
  id: string;
  customerId: string;
  type: 'initial_balance' | 'credit' | 'payment' | 'reversal';
  amount: number;
  reversalOf?: string | null;
  createdAt: string;
}

function effect(t: PushTx, byId: Map<string, PushTx>): number {
  if (t.type === 'credit' || t.type === 'initial_balance') return t.amount;
  if (t.type === 'payment') return -t.amount;
  const orig = t.reversalOf ? byId.get(t.reversalOf) : undefined;
  return orig ? -effect(orig, byId) : 0;
}

export interface PushDecision { id: string; accepted: boolean; duplicate?: boolean; reason?: string }

/**
 * Valida un lote contra el ledger del servidor.
 * - Idempotencia: id ya conocido = duplicado aceptado (no se reaplica).
 * - Abono que supera la deuda del servidor = rechazado (carrera multi-dispositivo).
 * - Reversa que dejaría saldo negativo = rechazada.
 */
export function validatePush(
  batch: PushTx[],
  serverTxs: PushTx[],
  serverBalances: Map<string, number>,
): PushDecision[] {
  const byId = new Map(serverTxs.map((t) => [t.id, t]));
  const balances = new Map(serverBalances);
  const decisions: PushDecision[] = [];

  for (const tx of batch.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (byId.has(tx.id)) { decisions.push({ id: tx.id, accepted: true, duplicate: true }); continue; }
    if (!Number.isInteger(tx.amount) || tx.amount <= 0) {
      decisions.push({ id: tx.id, accepted: false, reason: 'Monto inválido' }); continue;
    }
    const bal = balances.get(tx.customerId) ?? 0;
    if (tx.type === 'payment' && tx.amount > bal) {
      decisions.push({ id: tx.id, accepted: false, reason: `El abono supera la deuda actual en el servidor ($${bal})` }); continue;
    }
    const eff = effect(tx, byId);
    if (bal + eff < 0) {
      decisions.push({ id: tx.id, accepted: false, reason: 'La anulación dejaría el saldo en negativo' }); continue;
    }
    byId.set(tx.id, tx);
    balances.set(tx.customerId, bal + eff);
    decisions.push({ id: tx.id, accepted: true });
  }
  return decisions;
}

/** Estado de suscripción derivado de fechas (Fase 2: solo trial; Fase 3 lo extiende). */
export function subscriptionStatus(sub: { trialEndsAt: string; periodEndsAt: string | null; graceEndsAt: string | null }, now: Date): string {
  const t = now.getTime();
  if (new Date(sub.trialEndsAt).getTime() > t) return 'trial';
  if (sub.periodEndsAt && new Date(sub.periodEndsAt).getTime() > t) return 'active';
  if (sub.graceEndsAt && new Date(sub.graceEndsAt).getTime() > t) return 'grace';
  return 'suspended';
}

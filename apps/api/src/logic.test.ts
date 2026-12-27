import { describe, it, expect } from 'vitest';
import {
  hasValidPrivacyConsent, pilotExtensionEndsAt, PRIVACY_VERSION,
  validatePush, validateUsername, type PushTx,
} from './logic';

const tx = (p: Partial<PushTx>): PushTx => ({
  id: Math.random().toString(36).slice(2), customerId: 'c1', type: 'credit',
  amount: 10000, createdAt: new Date().toISOString(), ...p,
});

describe('sync validatePush', () => {
  it('acepta fiado y abono válido', () => {
    const a = tx({ amount: 20000 });
    const b = tx({ type: 'payment', amount: 5000 });
    const d = validatePush([a, b], [], new Map());
    expect(d.every((x) => x.accepted)).toBe(true);
  });

  it('rechaza abono mayor que la deuda del servidor (carrera multi-dispositivo)', () => {
    const server = [tx({ id: 's1', amount: 20000 })];
    const pay = tx({ type: 'payment', amount: 30000 });
    const d = validatePush([pay], server, new Map([['c1', 20000]]));
    expect(d[0].accepted).toBe(false);
    expect(d[0].reason).toMatch(/supera/);
  });

  it('idempotencia: reenviar el mismo UUID no duplica', () => {
    const a = tx({ id: 'mismo-id', amount: 10000 });
    const d = validatePush([a], [a], new Map([['c1', 10000]]));
    expect(d[0]).toMatchObject({ accepted: true, duplicate: true });
  });

  it('rechaza reversa que dejaría saldo negativo', () => {
    const credit = tx({ id: 'c', amount: 10000 });
    const pay = tx({ id: 'p', type: 'payment', amount: 10000 });
    const rev = tx({ id: 'r', type: 'reversal', amount: 10000, reversalOf: 'c' });
    const d = validatePush([rev], [credit, pay], new Map([['c1', 0]]));
    expect(d[0].accepted).toBe(false);
  });
});

describe('piloto: consentimiento y extensión gratuita', () => {
  it('exige aceptación expresa de la versión vigente del aviso', () => {
    expect(hasValidPrivacyConsent({ privacyAccepted: true, privacyVersion: PRIVACY_VERSION })).toBe(true);
    expect(hasValidPrivacyConsent({ privacyAccepted: false, privacyVersion: PRIVACY_VERSION })).toBe(false);
    expect(hasValidPrivacyConsent({ privacyAccepted: true, privacyVersion: 'otra-vieja' })).toBe(false);
    expect(hasValidPrivacyConsent({})).toBe(false);
  });

  it('extiende desde la fecha vigente si la prueba no ha vencido', () => {
    const now = new Date('2026-12-25T00:00:00.000Z');
    expect(pilotExtensionEndsAt('2026-12-31T00:00:00.000Z', 30, now)).toBe('2027-01-30T00:00:00.000Z');
  });

  it('si ya venció, la extensión gratuita parte de hoy y acota los días', () => {
    const now = new Date('2026-12-25T00:00:00.000Z');
    expect(pilotExtensionEndsAt('2026-12-01T00:00:00.000Z', 7, now)).toBe('2027-01-01T00:00:00.000Z');
    expect(pilotExtensionEndsAt('2026-12-01T00:00:00.000Z', 9999, now)).toBe('2027-03-25T00:00:00.000Z');
  });
});

describe('validateUsername', () => {
  it('normaliza y valida', () => {
    expect(validateUsername(' MiscelaneaJose ')).toBe('miscelaneajose');
    expect(validateUsername('ab')).toBeNull();
    expect(validateUsername('con espacios')).toBeNull();
  });
});

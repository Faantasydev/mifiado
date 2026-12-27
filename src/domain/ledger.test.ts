import { describe, it, expect } from 'vitest';
import {
  balanceOf,
  paymentError,
  validateAmount,
  canReverse,
  type Transaction,
} from './ledger';

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36).slice(2),
  customerId: 'c1',
  type: 'credit',
  amount: 10000,
  effectiveDate: '2026-12-24',
  createdAt: new Date().toISOString(),
  deviceId: 'dev1',
  syncedAt: null,
  ...p,
});

describe('ledger', () => {
  it('suma fiados y resta abonos', () => {
    const a = tx({ amount: 20000 });
    const b = tx({ type: 'payment', amount: 5000 });
    expect(balanceOf('c1', [a, b])).toBe(15000);
  });

  it('incluye saldo inicial del cuaderno', () => {
    expect(balanceOf('c1', [tx({ type: 'initial_balance', amount: 26000 })])).toBe(26000);
  });

  it('reversar un fiado lo deja como si no hubiera pasado', () => {
    const a = tx({ amount: 20000 });
    const r = tx({ type: 'reversal', amount: 20000, reversalOf: a.id });
    expect(balanceOf('c1', [a, r])).toBe(0);
    expect(canReverse(r, [a, r])).toBe(false);
    expect(canReverse(a, [a, r])).toBe(false);
  });

  it('rechaza abono mayor que la deuda y montos inválidos', () => {
    expect(paymentError(30000, 20000)).toMatch(/supera/);
    expect(paymentError(20000, 20000)).toBeNull();
    expect(validateAmount(0)).not.toBeNull();
    expect(validateAmount(-5)).not.toBeNull();
    expect(validateAmount(10.5)).not.toBeNull();
  });
});

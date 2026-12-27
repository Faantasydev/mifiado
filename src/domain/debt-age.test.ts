import { describe, expect, it } from 'vitest';
import { debtAge } from './debt-age';
import type { Transaction } from './ledger';

const tx = (id: string, type: Transaction['type'], amount: number, effectiveDate: string, reversalOf?: string): Transaction => ({
  id, type, amount, effectiveDate, reversalOf, customerId: 'c1',
  createdAt: '2026-12-27T12:00:00Z', deviceId: 'd', syncedAt: null,
});

describe('antigüedad del saldo', () => {
  it('usa fechas efectivas y reinicia al saldar la deuda', () => {
    const txs = [
      tx('a', 'initial_balance', 100, '2026-12-01'),
      tx('b', 'payment', 100, '2026-12-10'),
      tx('c', 'credit', 80, '2026-12-15'),
      tx('d', 'payment', 20, '2026-12-18'),
      tx('e', 'credit', 30, '2026-12-20'),
    ];
    expect(debtAge(txs.reverse(), '2026-12-27')).toEqual({ days: 12, lastPayment: '2026-12-18' });
  });
  it('omite originales reversados y sus reversas', () => {
    const txs = [
      tx('a', 'credit', 100, '2026-12-01'),
      tx('b', 'payment', 100, '2026-12-05'),
      tx('r', 'reversal', 100, '2026-12-20', 'b'),
    ];
    expect(debtAge(txs, '2026-12-27')).toEqual({ days: 26, lastPayment: null });
  });
  it('sin saldo devuelve cero y conserva el último abono efectivo', () => {
    expect(debtAge([tx('a', 'credit', 100, '2026-12-01'), tx('b', 'payment', 100, '2026-12-03')], '2026-12-27'))
      .toEqual({ days: 0, lastPayment: '2026-12-03' });
    expect(debtAge([], '2026-12-27')).toEqual({ days: 0, lastPayment: null });
  });
});

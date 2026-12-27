import type { Transaction } from './ledger';

/** Antigüedad del saldo continuo, según fechas efectivas del cliente. */
export function debtAge(txs: Transaction[], today: string): { days: number; lastPayment: string | null } {
  const reversed = new Set(txs.filter((t) => t.type === 'reversal').map((t) => t.reversalOf));
  const active = txs.filter((t) => t.type !== 'reversal' && !reversed.has(t.id) && t.effectiveDate <= today)
    .sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate) ||
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  let balance = 0;
  let since: string | null = null;
  let lastPayment: string | null = null;
  for (const tx of active) {
    const previous = balance;
    balance += tx.type === 'payment' ? -tx.amount : tx.amount;
    if (tx.type === 'payment') lastPayment = tx.effectiveDate;
    if (balance <= 0) since = null;
    else if (previous <= 0) since = tx.effectiveDate;
  }
  const days = since === null ? 0 : Math.max(0, Math.round(
    (Date.parse(today + 'T00:00:00Z') - Date.parse(since + 'T00:00:00Z')) / 86400000,
  ));
  return { days, lastPayment };
}

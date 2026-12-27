import { db } from './db';
import { balanceOf, type Transaction } from '../domain/ledger';
import { todayISO } from '../domain/money';

const prefix = 'promise:';
export function validDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}

export async function readPromises() {
  const rows = await db.settings.where('key').startsWith(prefix).toArray();
  return new Map(rows.map(r => [r.key.slice(prefix.length), r.value]));
}

export async function savePromise(id: string, date: string) {
  if (!date) return db.settings.delete(prefix + id);
  if (!validDate(date) || date < todayISO()) throw new Error('Elige hoy o una fecha futura.');
  await db.settings.put({ key: prefix + id, value: date });
}

export async function activePromises(txs: Transaction[]) {
  const dates = await readPromises();
  for (const id of dates.keys()) {
    if (balanceOf(id, txs) <= 0) {
      await savePromise(id, '');
      dates.delete(id);
    }
  }
  return dates;
}

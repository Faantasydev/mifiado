import { readPromises, validDate } from './promises';
import { db } from './db';
import { balanceOf, type Customer, type Transaction } from '../domain/ledger';
import { fmtCOP } from '../domain/money';
import { logAudit } from './repository';

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Excel: CSV con separador ; (abre directo en Excel/Calc en es-CO). */
export function exportExcel(customers: Customer[], txs: Transaction[]) {
  const byId = new Map(customers.map((c) => [c.id, c.name]));
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = [
    ['Cliente', 'Tipo', 'Valor COP', 'Fecha', 'Descripción'].join(';'),
    ...txs
      .slice()
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((t) =>
        [esc(byId.get(t.customerId) ?? ''), t.type, t.amount, t.effectiveDate, esc(t.description ?? '')].join(';'),
      ),
    '',
    ['Deudas actuales', '', '', '', ''].join(';'),
    ...customers
      .filter((c) => !c.archivedAt)
      .map((c) => [esc(c.name), 'Saldo', balanceOf(c.id, txs), '', ''].join(';')),
  ];
  download('mifiado-datos.csv', '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
  void logAudit('data_exported', 'Datos exportados', 'Excel · CSV').catch(() => {});
}

export function exportBackup() {
  return db.transaction('r', db.customers, db.transactions, db.settings, async () => {
    const data = {
      app: 'mifiado',
      version: 2,
      promises: Object.fromEntries(await readPromises()),
      exportedAt: new Date().toISOString(),
      customers: await db.customers.toArray(),
      transactions: await db.transactions.toArray(),
    };
    download('mifiado-respaldo.json', JSON.stringify(data, null, 2), 'application/json');
    void logAudit('backup_exported', 'Respaldo descargado').catch(() => {});
  });
}

export async function importBackup(file: File): Promise<void> {
  const data = JSON.parse(await file.text());
  if (data.app !== 'mifiado' || !Array.isArray(data.customers) || !Array.isArray(data.transactions))
    throw new Error('El archivo no es un respaldo de MiFiado válido.');
  await db.transaction('rw', db.customers, db.transactions, db.settings, async () => {
    await db.customers.bulkPut(data.customers);
    await db.transactions.bulkPut(data.transactions);
    for (const c of data.customers) {
      const date = data.promises?.[c.id];
      if (validDate(date)) await db.settings.put({ key: 'promise:' + c.id, value: date });
    }
  });
  await logAudit('backup_imported', 'Respaldo restaurado', `${data.customers.length} clientes · ${data.transactions.length} movimientos`);
}

/** Texto del estado de cuenta para compartir por WhatsApp (sin APIs). */
export function statementText(business: string, customer: Customer, txs: Transaction[]): string {
  const balance = balanceOf(customer.id, txs);
  const lines = txs
    .filter((t) => t.customerId === customer.id)
    .sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate))
    .slice(-10)
    .map((t) => {
      const sign = t.type === 'payment' ? 'Abono' : t.type === 'reversal' ? 'Anulación' : 'Fiado';
      return `• ${t.effectiveDate}: ${sign} ${fmtCOP(t.amount)}${t.description ? ` · ${t.description}` : ''}`;
    });
  return [
    `${business}`,
    `Estado de cuenta de ${customer.name}`,
    ...(lines.length ? ['Últimos movimientos:', ...lines] : []),
    balance > 0 ? `Saldo pendiente: ${fmtCOP(balance)}` : `Cliente al día. ¡Gracias por pagar a tiempo!`,
  ].join('\n');
}

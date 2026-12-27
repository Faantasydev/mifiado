import { db, DEVICE_ID, type AuditEvent } from './db';
import {
  balanceOf,
  paymentError,
  type Customer,
  type Transaction,
  type TxType,
} from '../domain/ledger';
import { uid, todayISO } from '../domain/money';

/** Repositorio: único punto que habla con IndexedDB (ver AGENTS.md regla 5). */

/** Registra un evento en el historial de auditoría local de este equipo. */
export async function logAudit(kind: string, label: string, detail?: string, customerId?: string): Promise<void> {
  const ev: AuditEvent = {
    id: uid(), kind, label, detail, customerId,
    createdAt: new Date().toISOString(), deviceId: DEVICE_ID,
  };
  await db.audit_events.add(ev);
}

export async function listAuditEvents(): Promise<AuditEvent[]> {
  return db.audit_events.toArray();
}

export async function listCustomers(): Promise<Customer[]> {
  return db.customers.toArray();
}

export async function allTransactions(): Promise<Transaction[]> {
  return db.transactions.toArray();
}

export async function createCustomer(input: {
  name: string;
  phone?: string;
  creditLimit?: number;
  initialBalance?: number;
  initialDate?: string;
  /** Deudas del cuaderno registradas al crear el cliente (alta rápida). */
  initialDebts?: Array<{ amount: number; description?: string; date?: string }>;
  /** Fase 4: true si el tendero registró la autorización del cliente para guardar su teléfono. */
  customerDataConsent?: boolean;
}): Promise<Customer> {
  const customer: Customer = {
    id: uid(),
    name: input.name.trim(),
    phone: input.phone?.trim() || undefined,
    creditLimit: input.creditLimit || undefined,
    archivedAt: null,
    createdAt: new Date().toISOString(),
    version: 1,
    updatedAt: new Date().toISOString(),
    syncedAt: null,
    dataConsentAt: input.customerDataConsent && input.phone?.trim() ? new Date().toISOString() : null,
  };
  await db.customers.add(customer);
  if (input.initialBalance && input.initialBalance > 0) {
    await addTransaction({
      customerId: customer.id,
      type: 'initial_balance',
      amount: input.initialBalance,
      description: 'Saldo anterior del cuaderno',
      effectiveDate: input.initialDate || todayISO(),
    });
  }
  for (const debt of input.initialDebts ?? []) {
    if (!debt.amount || debt.amount <= 0) continue;
    await addTransaction({
      customerId: customer.id,
      type: 'initial_balance',
      amount: debt.amount,
      description: debt.description?.trim() || 'Saldo anterior del cuaderno',
      effectiveDate: debt.date || todayISO(),
    });
  }
  const initialTotal = (input.initialBalance ?? 0) +
    (input.initialDebts ?? []).reduce((sum, d) => sum + (d.amount > 0 ? d.amount : 0), 0);
  await logAudit('customer_created', `Cliente creado: ${customer.name}`,
    initialTotal > 0 ? `Deuda inicial $${initialTotal.toLocaleString('es-CO')}` : undefined, customer.id);
  return customer;
}

export async function archiveCustomer(id: string): Promise<void> {
  const txs = await allTransactions();
  if (balanceOf(id, txs) !== 0) throw new Error('No se puede archivar un cliente con deuda pendiente.');
  const customer = await db.customers.get(id);
  await db.customers.update(id, { archivedAt: new Date().toISOString() });
  await logAudit('customer_archived', `Cliente archivado: ${customer?.name ?? ''}`, undefined, id);
}

export async function addTransaction(input: {
  customerId: string;
  type: Exclude<TxType, 'reversal'>;
  amount: number;
  description?: string;
  effectiveDate: string;
}): Promise<Transaction> {
  if (input.type === 'payment') {
    const txs = await allTransactions();
    const err = paymentError(input.amount, balanceOf(input.customerId, txs));
    if (err) throw new Error(err);
  }
  const tx: Transaction = {
    id: uid(),
    customerId: input.customerId,
    type: input.type,
    amount: input.amount,
    description: input.description?.trim() || undefined,
    effectiveDate: input.effectiveDate,
    createdAt: new Date().toISOString(),
    deviceId: DEVICE_ID,
    syncedAt: null,
  };
  await db.transactions.add(tx);
  return tx;
}

/** Anular = crear movimiento reversal que referencia al original. Nada se borra. */
export async function reverseTransaction(original: Transaction): Promise<Transaction> {
  const tx: Transaction = {
    id: uid(),
    customerId: original.customerId,
    type: 'reversal',
    amount: original.amount,
    description: `Anulación de ${original.type === 'payment' ? 'abono' : 'fiado'} del ${original.effectiveDate}`,
    reversalOf: original.id,
    effectiveDate: todayISO(),
    createdAt: new Date().toISOString(),
    deviceId: DEVICE_ID,
    syncedAt: null,
  };
  await db.transactions.add(tx);
  return tx;
}

export async function unsyncedCount(): Promise<number> {
  const txs = await db.transactions.toArray();
  return txs.filter((t) => t.syncedAt === null).length;
}

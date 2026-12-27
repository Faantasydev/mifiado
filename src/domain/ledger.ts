/** Reglas financieras de MiFiado (ver docs/02-business-rules.md).
 * El saldo de un cliente se calcula desde el ledger; nunca se edita a mano.
 * Montos: pesos colombianos enteros > 0. */

export type TxType = 'initial_balance' | 'credit' | 'payment' | 'reversal';

export interface Transaction {
  id: string;
  customerId: string;
  type: TxType;
  amount: number; // COP entero > 0
  description?: string;
  /** Solo en type='reversal': id del movimiento anulado. */
  reversalOf?: string;
  /** Fecha efectiva elegida por el tendero (puede ser anterior). */
  effectiveDate: string; // YYYY-MM-DD
  createdAt: string; // ISO registro
  deviceId: string;
  syncedAt: string | null; // null = sin respaldar
  syncError?: string; // motivo de rechazo del servidor (Fase 2)
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  creditLimit?: number;
  archivedAt: string | null;
  createdAt: string;
  version?: number; // Fase 2: resolución de conflictos (último escritor gana)
  updatedAt?: string;
  syncedAt?: string | null;
  /** Fase 4: fecha en que el tendero registró la autorización del cliente
   *  para guardar su teléfono. Solo aplica si hay teléfono. */
  dataConsentAt?: string | null;
}

export function validateAmount(amount: number): string | null {
  if (!Number.isInteger(amount) || amount <= 0) return 'El valor debe ser mayor que cero.';
  return null;
}

/** Efecto de un movimiento sobre el saldo (+ suma deuda, - resta deuda). */
export function effectOf(tx: Transaction, byId: Map<string, Transaction>): number {
  switch (tx.type) {
    case 'initial_balance':
    case 'credit':
      return tx.amount;
    case 'payment':
      return -tx.amount;
    case 'reversal': {
      const original = tx.reversalOf ? byId.get(tx.reversalOf) : undefined;
      if (!original) return 0;
      return -effectOf(original, byId);
    }
  }
}

export function balanceOf(customerId: string, txs: Transaction[]): number {
  const byId = new Map(txs.map((t) => [t.id, t]));
  return txs
    .filter((t) => t.customerId === customerId)
    .reduce((sum, t) => sum + effectOf(t, byId), 0);
}

/** Regla cerrada: abono mayor que la deuda actual se rechaza. */
export function paymentError(amount: number, currentBalance: number): string | null {
  const amountErr = validateAmount(amount);
  if (amountErr) return amountErr;
  if (amount > currentBalance)
    return `El abono ($${amount.toLocaleString('es-CO')}) supera la deuda actual ($${currentBalance.toLocaleString('es-CO')}). Corrige el valor.`;
  return null;
}

/** Límite por cliente: solo advierte, no bloquea. */
export function overLimitWarning(
  customer: Customer,
  newBalance: number,
): string | null {
  if (customer.creditLimit && newBalance > customer.creditLimit)
    return `${customer.name} superará su límite de $${customer.creditLimit.toLocaleString('es-CO')}. ¿Registrar de todas formas?`;
  return null;
}

export function isReversed(tx: Transaction, txs: Transaction[]): boolean {
  return txs.some((t) => t.type === 'reversal' && t.reversalOf === tx.id);
}

/** Un reversa no se puede reversar a sí misma. */
export function canReverse(tx: Transaction, txs: Transaction[]): boolean {
  return tx.type !== 'reversal' && !isReversed(tx, txs);
}

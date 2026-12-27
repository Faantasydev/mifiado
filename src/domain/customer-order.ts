import { balanceOf, type Customer, type Transaction } from './ledger';

export type DebtOrder = 'highest' | 'lowest';

/** Ordena por el saldo del ledger sin modificar la lista original. */
export function orderCustomersByDebt(
  customers: Customer[], transactions: Transaction[], order: DebtOrder,
): Customer[] {
  const balances = new Map(customers.map((customer) => [customer.id, balanceOf(customer.id, transactions)]));
  const direction = order === 'highest' ? -1 : 1;
  return [...customers].sort((a, b) =>
    direction * (balances.get(a.id)! - balances.get(b.id)!) ||
    a.name.localeCompare(b.name, 'es') || a.id.localeCompare(b.id));
}

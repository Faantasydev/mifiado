import { describe, expect, it } from 'vitest';
import { orderCustomersByDebt } from './customer-order';
import type { Customer, Transaction } from './ledger';

const customers: Customer[] = ['Ana', 'Luis', 'José'].map((name) => ({
  id: name, name, archivedAt: null, createdAt: '',
}));
const movement = (customerId: string, amount: number, type: Transaction['type']): Transaction => ({
  id: customerId + type, customerId, amount, type, effectiveDate: '', createdAt: '', deviceId: '', syncedAt: null,
});
const transactions = [
  movement('Ana', 100, 'credit'), movement('Ana', 80, 'payment'),
  movement('Luis', 50, 'initial_balance'),
];

describe('orden por deuda pendiente', () => {
  it('ordena por saldo neto en ambos sentidos, incluyendo clientes al día', () => {
    expect(orderCustomersByDebt(customers, transactions, 'highest').map(c => c.name)).toEqual(['Luis', 'Ana', 'José']);
    expect(orderCustomersByDebt(customers, transactions, 'lowest').map(c => c.name)).toEqual(['José', 'Ana', 'Luis']);
    expect(customers.map(c => c.name)).toEqual(['Ana', 'Luis', 'José']);
  });
  it('desempata por nombre', () => {
    expect(orderCustomersByDebt(customers, [], 'highest').map(c => c.name)).toEqual(['Ana', 'José', 'Luis']);
  });
});

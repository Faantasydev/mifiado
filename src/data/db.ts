import Dexie, { type Table } from 'dexie';
import type { Customer, Transaction } from '../domain/ledger';

export interface Setting {
  key: string;
  value: string;
}

/** Evento de auditoría local: qué se hizo en la app (no es el ledger financiero). */
export interface AuditEvent {
  id: string;
  kind: string;
  label: string;
  detail?: string;
  customerId?: string;
  createdAt: string;
  deviceId: string;
}

class MiFiadoDB extends Dexie {
  customers!: Table<Customer, string>;
  transactions!: Table<Transaction, string>;
  settings!: Table<Setting, string>;
  audit_events!: Table<AuditEvent, string>;

  constructor() {
    super('mifiado');
    this.version(1).stores({
      customers: 'id, name, archivedAt',
      transactions: 'id, customerId, type, createdAt, syncedAt',
      settings: 'key',
    });
    // Fase 2: mismos almacenes; customers gana version/updatedAt/syncedAt (campos, no índices nuevos)
    this.version(2).stores({
      customers: 'id, name, archivedAt',
      transactions: 'id, customerId, type, createdAt, syncedAt',
      settings: 'key',
    });
    // Historial/auditoría local: eventos de actividad no financieros.
    this.version(3).stores({
      customers: 'id, name, archivedAt',
      transactions: 'id, customerId, type, createdAt, syncedAt',
      settings: 'key',
      audit_events: 'id, kind, createdAt, customerId',
    });
  }
}

export const db = new MiFiadoDB();

export const DEVICE_ID = (() => {
  const k = 'mifiado-device-id';
  let id = localStorage.getItem(k);
  if (!id) {
    id = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
    localStorage.setItem(k, id);
  }
  return id;
})();

export async function getSetting(key: string): Promise<string | null> {
  const row = await db.settings.get(key);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db.settings.put({ key, value });
}

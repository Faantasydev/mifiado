-- MiFiado Fase 2: esquema inicial D1 (ver docs/04-database-sync-security.md)
-- Una BD compartida; aislamiento por business_id derivado de la sesión.

CREATE TABLE businesses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id),
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  created_at TEXT NOT NULL
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  business_id TEXT NOT NULL REFERENCES businesses(id),
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE subscriptions (
  business_id TEXT PRIMARY KEY REFERENCES businesses(id),
  status TEXT NOT NULL DEFAULT 'trial',
  trial_ends_at TEXT NOT NULL,
  period_ends_at TEXT,
  grace_ends_at TEXT
);

CREATE TABLE customers (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id),
  name TEXT NOT NULL,
  phone TEXT,
  credit_limit INTEGER,
  archived_at TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  synced_at TEXT NOT NULL
);
CREATE INDEX idx_customers_business ON customers(business_id, updated_at);

CREATE TABLE transactions (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id),
  customer_id TEXT NOT NULL REFERENCES customers(id),
  type TEXT NOT NULL CHECK (type IN ('initial_balance','credit','payment','reversal')),
  amount_cop INTEGER NOT NULL CHECK (amount_cop > 0),
  description TEXT,
  reversal_of TEXT,
  effective_date TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  device_id TEXT,
  synced_at TEXT NOT NULL
);
CREATE INDEX idx_tx_business_synced ON transactions(business_id, synced_at);
CREATE INDEX idx_tx_customer ON transactions(business_id, customer_id, effective_date);

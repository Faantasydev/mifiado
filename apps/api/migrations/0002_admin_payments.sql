-- Fase 3: pagos, sesiones admin y límite de intentos de login.

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id),
  amount_cop INTEGER NOT NULL,
  method TEXT NOT NULL,
  days INTEGER NOT NULL DEFAULT 365,
  confirmed_by TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL
);
CREATE INDEX idx_payments_business ON payments(business_id, created_at);

CREATE TABLE admin_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE login_attempts (
  username TEXT NOT NULL,
  attempted_at TEXT NOT NULL
);
CREATE INDEX idx_login_attempts ON login_attempts(username, attempted_at);

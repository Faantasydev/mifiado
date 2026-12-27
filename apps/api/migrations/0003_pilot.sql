-- Fase 4 (piloto): consentimiento de privacidad, auditoría admin,
-- incidencias/soporte y autorizaciones temporales de acceso para soporte.
-- Sin borrados automáticos: ninguna tabla elimina datos de negocio.

CREATE TABLE consents (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  privacy_version TEXT NOT NULL,
  accepted_at TEXT NOT NULL,
  UNIQUE (business_id, user_id, privacy_version)
);
CREATE INDEX idx_consents_business ON consents(business_id, accepted_at);

CREATE TABLE audit_log (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  business_id TEXT REFERENCES businesses(id),
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_audit_created ON audit_log(created_at DESC);
CREATE INDEX idx_audit_business ON audit_log(business_id, created_at DESC);

CREATE TABLE support_tickets (
  id TEXT PRIMARY KEY,
  business_id TEXT REFERENCES businesses(id),
  category TEXT NOT NULL DEFAULT 'otro',
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'abierta',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_tickets_business ON support_tickets(business_id, created_at DESC);

-- Autorización temporal que el comerciante concede para que soporte revise
-- información técnica/financiera suya. Sin una fila vigente, el panel no
-- debe acceder a datos financieros particulares de ese negocio.
CREATE TABLE support_grants (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id),
  granted_by_user_id TEXT NOT NULL REFERENCES users(id),
  purpose TEXT NOT NULL,
  granted_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE INDEX idx_grants_business ON support_grants(business_id, expires_at DESC);

-- Autorización del cliente del tendero para guardar su teléfono (opcional).
ALTER TABLE customers ADD COLUMN data_consent_at TEXT;

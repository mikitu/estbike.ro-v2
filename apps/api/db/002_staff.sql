CREATE TABLE IF NOT EXISTS staff_accounts (
  id uuid PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS staff_roles (
  code VARCHAR(64) COLLATE "C" PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS staff_role_permissions (
  role_code VARCHAR(64) COLLATE "C" NOT NULL,
  permission VARCHAR(96) COLLATE "C" NOT NULL,
  PRIMARY KEY (role_code, permission),
  FOREIGN KEY (role_code) REFERENCES staff_roles(code)
);

CREATE TABLE IF NOT EXISTS staff_account_roles (
  staff_id uuid NOT NULL,
  role_code VARCHAR(64) COLLATE "C" NOT NULL,
  PRIMARY KEY(staff_id, role_code),
  FOREIGN KEY (staff_id) REFERENCES staff_accounts(id),
  FOREIGN KEY (role_code) REFERENCES staff_roles(code)
);

CREATE TABLE IF NOT EXISTS staff_sessions (
  token_hash CHAR(64) COLLATE "C" PRIMARY KEY,
  staff_id uuid NOT NULL,
  issued_via text CHECK (issued_via IN ('development')) NOT NULL,
  expires_at timestamptz(3) NOT NULL,
  revoked_at timestamptz(3),
  FOREIGN KEY (staff_id) REFERENCES staff_accounts(id)
);

CREATE INDEX IF NOT EXISTS staff_sessions_expiry_idx ON staff_sessions (expires_at);

CREATE TABLE IF NOT EXISTS business_locations (
  id uuid PRIMARY KEY,
  slug VARCHAR(80) COLLATE "C" UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  capabilities jsonb NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS staff_location_assignments (
  staff_id uuid NOT NULL,
  location_id uuid NOT NULL,
  PRIMARY KEY(staff_id, location_id),
  FOREIGN KEY (staff_id) REFERENCES staff_accounts(id),
  FOREIGN KEY (location_id) REFERENCES business_locations(id)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY,
  actor_id uuid NOT NULL,
  action VARCHAR(96) COLLATE "C" NOT NULL,
  resource_id VARCHAR(100) COLLATE "C" NOT NULL,
  request_id VARCHAR(100) COLLATE "C",
  recorded_at timestamptz(3) NOT NULL,
  FOREIGN KEY (actor_id) REFERENCES staff_accounts(id)
);

CREATE INDEX IF NOT EXISTS audit_resource_idx ON audit_events (resource_id, recorded_at);

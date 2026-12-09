CREATE TABLE IF NOT EXISTS requests (
  id uuid PRIMARY KEY,
  kind text CHECK (kind IN ('vehicle-enquiry', 'appointment')) NOT NULL,
  contact_name VARCHAR(100) NOT NULL,
  contact_phone VARCHAR(25),
  contact_email VARCHAR(120),
  initial_status text CHECK (initial_status IN ('requested', 'awaiting_confirmation', 'confirmed', 'in_progress', 'completed', 'cancelled')) NOT NULL,
  status text CHECK (status IN ('requested', 'awaiting_confirmation', 'confirmed', 'in_progress', 'completed', 'cancelled')) NOT NULL,
  version INT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz(3) NOT NULL,
  updated_at timestamptz(3) NOT NULL,
  idempotency_key VARCHAR(128) COLLATE "C" UNIQUE,
  payload_hash CHAR(64) COLLATE "C",
  CHECK (NULLIF(contact_phone, '') IS NOT NULL OR contact_email IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS requests_created_idx ON requests (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS requests_kind_created_idx ON requests (kind, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS requests_status_created_idx ON requests (status, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS quote_requests (
  request_id uuid PRIMARY KEY,
  vehicle_context jsonb NOT NULL,
  message VARCHAR(700),
  FOREIGN KEY (request_id) REFERENCES requests (id)
);

CREATE TABLE IF NOT EXISTS service_requests (
  request_id uuid PRIMARY KEY,
  vehicle_type VARCHAR(32) NOT NULL,
  manufacturer VARCHAR(120) NOT NULL,
  model VARCHAR(120) NOT NULL,
  model_year VARCHAR(20),
  vehicle_version VARCHAR(120),
  engine VARCHAR(120),
  vehicle_id VARCHAR(128),
  category_id VARCHAR(32) NOT NULL,
  description TEXT NOT NULL,
  notes TEXT,
  workshop_location_id VARCHAR(128),
  preferred_date DATE NOT NULL,
  confirmed_date DATE,
  FOREIGN KEY (request_id) REFERENCES requests (id)
);

CREATE TABLE IF NOT EXISTS request_status_history (
  request_id uuid NOT NULL,
  version INT NOT NULL CHECK (version > 0),
  from_status text CHECK (from_status IN ('requested', 'awaiting_confirmation', 'confirmed', 'in_progress', 'completed', 'cancelled')),
  to_status text CHECK (to_status IN ('requested', 'awaiting_confirmation', 'confirmed', 'in_progress', 'completed', 'cancelled')) NOT NULL,
  changed_at timestamptz(3) NOT NULL,
  changed_by VARCHAR(100),
  note VARCHAR(1000),
  PRIMARY KEY (request_id, version),
  FOREIGN KEY (request_id) REFERENCES requests (id),
  CHECK ((version = 1 AND from_status IS NULL AND changed_by IS NULL) OR
         (version > 1 AND from_status IS NOT NULL AND changed_by IS NOT NULL))
);

ALTER TABLE service_requests
  ADD COLUMN catalogue_vehicle_id uuid REFERENCES vehicles(id),
  ADD COLUMN catalogue_variant_id uuid REFERENCES vehicle_variants(id),
  ADD COLUMN website_account_id uuid REFERENCES website_accounts(id),
  ADD COLUMN alternative_date date CHECK (alternative_date <> preferred_date),
  ADD COLUMN flexible_date boolean NOT NULL DEFAULT false,
  ADD COLUMN public_payload_hash char(64);

CREATE TABLE service_request_attachments (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL REFERENCES service_requests(request_id),
  filename varchar(180) NOT NULL,
  mime text NOT NULL CHECK (mime IN ('image/jpeg','image/png','application/pdf')),
  bytes integer NOT NULL CHECK (bytes BETWEEN 1 AND 10485760),
  bucket text NOT NULL,
  object_key text NOT NULL UNIQUE
);
CREATE INDEX service_request_attachments_request_idx ON service_request_attachments(request_id);

CREATE TABLE service_request_limits (
  key text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 1
);
CREATE INDEX service_request_limits_expiry_idx ON service_request_limits(expires_at);

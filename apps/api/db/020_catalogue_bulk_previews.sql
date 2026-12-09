CREATE TABLE catalogue_bulk_previews (
  id uuid PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES staff_accounts(id),
  signature text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX catalogue_bulk_previews_expiry_idx ON catalogue_bulk_previews (expires_at);

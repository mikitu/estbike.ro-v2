CREATE TABLE website_saved_items (
  account_id uuid NOT NULL REFERENCES website_accounts(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('vehicle', 'favorite', 'kit')),
  item_id varchar(192) COLLATE "C" NOT NULL,
  payload jsonb,
  updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (account_id, kind, item_id),
  CHECK ((kind = 'favorite' AND payload IS NULL) OR
         (kind <> 'favorite' AND payload IS NOT NULL AND jsonb_typeof(payload) = 'object'))
);

CREATE TABLE website_saved_changes (
  account_id uuid NOT NULL REFERENCES website_accounts(id) ON DELETE CASCADE,
  change_id uuid NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (account_id, change_id)
);

CREATE INDEX website_saved_changes_expiry_idx ON website_saved_changes (account_id, applied_at);

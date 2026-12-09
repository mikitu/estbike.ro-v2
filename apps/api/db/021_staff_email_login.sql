ALTER TABLE staff_accounts
  ADD COLUMN email_login_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN email_verified_at timestamptz(3);

ALTER TABLE staff_sessions DROP CONSTRAINT staff_sessions_issued_via_check;
ALTER TABLE staff_sessions ADD CONSTRAINT staff_sessions_issued_via_check
  CHECK (issued_via IN ('development', 'email'));

CREATE TABLE staff_email_challenges (
  token_hash char(64) COLLATE "C" PRIMARY KEY,
  staff_id uuid NOT NULL REFERENCES staff_accounts(id),
  expires_at timestamptz(3) NOT NULL,
  consumed_at timestamptz(3)
);

CREATE INDEX staff_email_challenges_pending_idx ON staff_email_challenges (staff_id)
  WHERE consumed_at IS NULL;
CREATE INDEX staff_email_challenges_expiry_idx ON staff_email_challenges (expires_at);

CREATE TABLE staff_email_login_limits (
  key text COLLATE "C" PRIMARY KEY,
  attempts integer NOT NULL,
  expires_at timestamptz(3) NOT NULL
);

CREATE INDEX staff_email_login_limits_expiry_idx ON staff_email_login_limits (expires_at);

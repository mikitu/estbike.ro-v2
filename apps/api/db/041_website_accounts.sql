CREATE TABLE website_accounts (
  id uuid PRIMARY KEY,
  email varchar(254) COLLATE "C" NOT NULL UNIQUE,
  email_verified_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE website_email_challenges (
  id uuid PRIMARY KEY,
  email varchar(254) COLLATE "C" NOT NULL UNIQUE,
  code_hash char(64) NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL
);

CREATE INDEX website_email_challenges_expiry_idx ON website_email_challenges (expires_at);

CREATE TABLE website_email_limits (
  key text COLLATE "C" PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 1,
  expires_at timestamptz NOT NULL
);

CREATE INDEX website_email_limits_expiry_idx ON website_email_limits (expires_at);

CREATE TABLE website_sessions (
  token_hash char(64) COLLATE "C" PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES website_accounts(id),
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE INDEX website_sessions_expiry_idx ON website_sessions (expires_at);

-- Only observations and decisions. No writes to products, offers or Showroom.
CREATE TABLE supplier_news_runs (
  id uuid PRIMARY KEY,
  supplier_id uuid NOT NULL REFERENCES suppliers,
  checked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  observed_at timestamptz,
  scope text NOT NULL,
  status text NOT NULL CHECK (status IN ('complete','partial','error')),
  line_count integer NOT NULL CHECK (line_count >= 0),
  issue text,
  changes integer NOT NULL DEFAULT 0
);
CREATE INDEX supplier_news_latest ON supplier_news_runs(supplier_id,checked_at DESC);

CREATE TABLE supplier_news_baselines (
  supplier_id uuid NOT NULL REFERENCES suppliers,
  scope text NOT NULL,
  observed_at timestamptz NOT NULL,
  entries jsonb NOT NULL,
  PRIMARY KEY(supplier_id,scope)
);
CREATE TABLE supplier_news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL REFERENCES suppliers,
  run_id uuid NOT NULL REFERENCES supplier_news_runs,
  scope text NOT NULL,
  sku text NOT NULL,
  kind text NOT NULL CHECK(kind IN ('model','product','variant','duplicate','changed','missing')),
  previous jsonb,
  proposed jsonb,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected')),
  decided_by uuid REFERENCES staff_accounts,
  decided_at timestamptz,
  superseded_at timestamptz,
  CHECK ((state='pending' AND decided_by IS NULL AND decided_at IS NULL) OR
         (state<>'pending' AND decided_by IS NOT NULL AND decided_at IS NOT NULL)),
  CHECK (kind<>'duplicate' OR state<>'approved')
);
CREATE UNIQUE INDEX supplier_news_current ON supplier_news(supplier_id,scope,sku) WHERE superseded_at IS NULL;
CREATE INDEX supplier_news_queue ON supplier_news(state,recorded_at DESC,id);

CREATE TABLE adventure_daily_tips (
  id uuid PRIMARY KEY,
  headline text NOT NULL CHECK (length(btrim(headline)) BETWEEN 1 AND 100),
  content text NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 600),
  universe text NOT NULL CHECK (universe IN ('moto','velo','atv-ssv','snow','marine')),
  category text NOT NULL CHECK (category IN ('equipment','maintenance','riding','preparation')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  working_state text DEFAULT 'draft' CHECK (working_state IN ('draft','review')),
  published_version integer,
  first_published_at timestamptz,
  withdrawn_at timestamptz,
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  updated_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((published_version IS NULL) = (first_published_at IS NULL)),
  CHECK (published_version IS NOT NULL OR (withdrawn_at IS NULL AND working_state IS NOT NULL)),
  CHECK (published_version IS NULL OR published_version <= version)
);

CREATE TABLE adventure_daily_tip_publications (
  tip_id uuid NOT NULL REFERENCES adventure_daily_tips(id),
  version integer NOT NULL CHECK (version > 0),
  headline text NOT NULL,
  content text NOT NULL,
  universe text NOT NULL,
  category text NOT NULL,
  published_by uuid NOT NULL REFERENCES staff_accounts(id),
  published_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tip_id, version)
);

ALTER TABLE adventure_daily_tips ADD FOREIGN KEY (id, published_version)
  REFERENCES adventure_daily_tip_publications(tip_id, version);

CREATE INDEX adventure_daily_tips_registry ON adventure_daily_tips(updated_at DESC, id);
CREATE INDEX adventure_daily_tips_public ON adventure_daily_tips(first_published_at DESC, id)
  WHERE published_version IS NOT NULL AND withdrawn_at IS NULL;

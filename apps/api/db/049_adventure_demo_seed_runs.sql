CREATE TABLE adventure_demo_seed_runs (
  dataset text PRIMARY KEY,
  seeded_at timestamptz NOT NULL DEFAULT now()
);

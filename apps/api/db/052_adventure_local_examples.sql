-- Local non-geographic examples. No association with route access, GPX or map providers.
CREATE TABLE adventure_route_examples (
  code text PRIMARY KEY,
  is_demo boolean NOT NULL DEFAULT true CHECK (is_demo),
  dataset jsonb NOT NULL CHECK (jsonb_typeof(dataset)='object')
);

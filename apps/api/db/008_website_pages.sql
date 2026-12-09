CREATE TABLE IF NOT EXISTS website_demo_pages (
  path text PRIMARY KEY CHECK (path LIKE '/%'),
  template text NOT NULL,
  page_kind text NOT NULL CHECK (page_kind IN ('content','shop','showroom','directory','editorial','customer-shell','redirect')),
  redirect_to text,
  page_data jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS website_demo_bindings (
  path text NOT NULL REFERENCES website_demo_pages(path) ON DELETE CASCADE,
  section text NOT NULL,
  collection text NOT NULL,
  source_key text NOT NULL,
  position integer NOT NULL CHECK (position >= 0),
  PRIMARY KEY(path, section, position),
  FOREIGN KEY(collection, source_key) REFERENCES frontend_demo_records(collection, source_key)
);

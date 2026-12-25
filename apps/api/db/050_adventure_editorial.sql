CREATE TABLE adventure_articles (
  id uuid PRIMARY KEY,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  external_key text UNIQUE,
  is_demo boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  published_revision integer,
  working_revision integer,
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  updated_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  first_published_at timestamptz,
  archived_at timestamptz
);

CREATE TABLE adventure_article_revisions (
  article_id uuid NOT NULL REFERENCES adventure_articles(id),
  number integer NOT NULL CHECK (number > 0),
  state text NOT NULL CHECK (state IN ('draft','review','published','archived')),
  document jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object' AND NOT (document ? 'blocks')),
  notes text,
  change_summary text,
  source text NOT NULL,
  minutes integer NOT NULL CHECK (minutes > 0),
  manifest_hash text,
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES staff_accounts(id),
  reviewed_at timestamptz,
  published_by uuid REFERENCES staff_accounts(id),
  published_at timestamptz,
  PRIMARY KEY (article_id, number),
  CHECK ((state = 'published') = (published_at IS NOT NULL))
);

ALTER TABLE adventure_articles
  ADD FOREIGN KEY (id, published_revision) REFERENCES adventure_article_revisions(article_id,number),
  ADD FOREIGN KEY (id, working_revision) REFERENCES adventure_article_revisions(article_id,number),
  ADD CHECK (published_revision IS DISTINCT FROM working_revision OR published_revision IS NULL);
CREATE INDEX adventure_article_registry ON adventure_articles (updated_at DESC,id);

CREATE TABLE adventure_article_blocks (
  article_id uuid NOT NULL,
  revision integer NOT NULL,
  id uuid NOT NULL,
  position integer NOT NULL CHECK (position >= 0),
  block jsonb NOT NULL CHECK (block->>'id' = id::text AND block->>'schemaVersion' = '1'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (article_id,revision,id),
  UNIQUE (article_id,revision,position) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (article_id,revision) REFERENCES adventure_article_revisions(article_id,number)
);

ALTER TABLE adventure_media ALTER COLUMN content_id DROP NOT NULL;
ALTER TABLE adventure_media ADD COLUMN article_id uuid REFERENCES adventure_articles(id);
ALTER TABLE adventure_media ADD CHECK (num_nonnulls(content_id,article_id)=1 AND (article_id IS NULL OR role IN ('hero','gallery','video')));
CREATE INDEX adventure_media_articles ON adventure_media(article_id) WHERE article_id IS NOT NULL;

CREATE TABLE adventure_article_references (
  article_id uuid NOT NULL,
  revision integer NOT NULL,
  kind text NOT NULL CHECK (kind IN ('article','product','variant','category','vehicle','configuration','destination','route','experience','event','session','organiser','media')),
  target_id uuid NOT NULL,
  related_article uuid GENERATED ALWAYS AS (CASE WHEN kind='article' THEN target_id END) STORED REFERENCES adventure_articles(id),
  product uuid GENERATED ALWAYS AS (CASE WHEN kind='product' THEN target_id END) STORED REFERENCES products(id),
  variant uuid GENERATED ALWAYS AS (CASE WHEN kind='variant' THEN target_id END) STORED REFERENCES product_variants(id),
  category uuid GENERATED ALWAYS AS (CASE WHEN kind='category' THEN target_id END) STORED REFERENCES product_categories(id),
  vehicle uuid GENERATED ALWAYS AS (CASE WHEN kind='vehicle' THEN target_id END) STORED REFERENCES vehicles(id),
  configuration uuid GENERATED ALWAYS AS (CASE WHEN kind='configuration' THEN target_id END) STORED REFERENCES vehicle_variants(id),
  adventure_id uuid GENERATED ALWAYS AS (CASE WHEN kind IN ('destination','route','experience','event') THEN target_id END) STORED,
  adventure_kind text GENERATED ALWAYS AS (CASE WHEN kind IN ('destination','route','experience') THEN kind WHEN kind='event' THEN 'experience' END) STORED,
  session uuid GENERATED ALWAYS AS (CASE WHEN kind='session' THEN target_id END) STORED REFERENCES adventure_sessions(id),
  organiser uuid GENERATED ALWAYS AS (CASE WHEN kind='organiser' THEN target_id END) STORED REFERENCES adventure_organisers(id),
  media uuid GENERATED ALWAYS AS (CASE WHEN kind='media' THEN target_id END) STORED REFERENCES adventure_media(id),
  PRIMARY KEY (article_id,revision,kind,target_id),
  FOREIGN KEY (article_id,revision) REFERENCES adventure_article_revisions(article_id,number),
  FOREIGN KEY (adventure_id,adventure_kind) REFERENCES adventure_content(id,kind),
  CHECK (related_article IS DISTINCT FROM article_id)
);
CREATE INDEX adventure_article_reference_target ON adventure_article_references(kind,target_id,article_id,revision);

CREATE FUNCTION adventure_editorial_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'adventure_article_revisions' THEN
    IF OLD.state = 'published' THEN RAISE EXCEPTION 'Published article revision is immutable'; END IF;
  ELSIF EXISTS (
    SELECT 1 FROM adventure_article_revisions
    WHERE article_id = coalesce(NEW.article_id, OLD.article_id)
      AND number = coalesce(NEW.revision, OLD.revision) AND state = 'published'
  ) THEN
    RAISE EXCEPTION 'Published article revision content is immutable';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER adventure_article_revision_immutable BEFORE UPDATE OR DELETE ON adventure_article_revisions
  FOR EACH ROW EXECUTE FUNCTION adventure_editorial_immutable();
CREATE TRIGGER adventure_article_block_immutable BEFORE INSERT OR UPDATE OR DELETE ON adventure_article_blocks
  FOR EACH ROW EXECUTE FUNCTION adventure_editorial_immutable();
CREATE TRIGGER adventure_article_reference_immutable BEFORE INSERT OR UPDATE OR DELETE ON adventure_article_references
  FOR EACH ROW EXECUTE FUNCTION adventure_editorial_immutable();

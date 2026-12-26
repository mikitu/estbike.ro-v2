ALTER TABLE adventure_content ADD COLUMN editorial_concept boolean NOT NULL DEFAULT false;
ALTER TABLE adventure_content ADD CONSTRAINT adventure_editorial_concept_kind
  CHECK (NOT editorial_concept OR (kind IN ('route','experience') AND NOT is_demo));

-- Keep operational eligibility separate from editorial discovery.
CREATE OR REPLACE VIEW adventure_public_content AS
SELECT c.* FROM adventure_content c
LEFT JOIN adventure_organisers o ON o.id=c.organiser_id
LEFT JOIN adventure_route_access a ON a.id=c.id
WHERE c.publication='published' AND NOT c.is_demo AND NOT c.editorial_concept
  AND (c.kind <> 'route' OR (a.approved_at IS NOT NULL AND a.access='permitted' AND a.verification='verified'))
  AND (c.kind <> 'experience' OR (o.verified AND o.relationship='active' AND NOT o.is_demo));

CREATE FUNCTION adventure_discovery_content(local_demo boolean)
RETURNS SETOF adventure_content
LANGUAGE sql STABLE AS $$
  SELECT * FROM adventure_web_content(local_demo)
  UNION ALL
  SELECT c.* FROM adventure_content c WHERE c.editorial_concept AND c.publication='published'
$$;

CREATE TABLE adventure_discovery_disciplines (
  universe text NOT NULL CHECK (universe IN ('moto','velo','atv-ssv','snow','marine')),
  discipline text NOT NULL CHECK (length(btrim(discipline)) BETWEEN 1 AND 200),
  PRIMARY KEY (universe, discipline)
);

CREATE TABLE adventure_discovery_pages (
  universe text PRIMARY KEY CHECK (universe IN ('moto','velo','atv-ssv','snow','marine')),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  summary text NOT NULL CHECK (length(btrim(summary)) BETWEEN 1 AND 12000),
  hero_media_id uuid REFERENCES adventure_media(id),
  highlights text[] NOT NULL DEFAULT '{}',
  featured_experience_id uuid REFERENCES adventure_content(id),
  featured_from timestamptz,
  featured_until timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  CHECK (featured_until IS NULL OR featured_from IS NULL OR featured_until > featured_from),
  CHECK (featured_experience_id IS NOT NULL OR (featured_from IS NULL AND featured_until IS NULL))
);

CREATE TABLE adventure_discovery_navigation (
  universe text NOT NULL REFERENCES adventure_discovery_pages(universe),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL,
  description text NOT NULL,
  icon text NOT NULL,
  filter text NOT NULL CHECK (filter IN ('discipline','electric','experience')),
  filter_value text,
  hero_media_id uuid REFERENCES adventure_media(id),
  position integer NOT NULL CHECK (position >= 0),
  PRIMARY KEY (universe,slug),
  UNIQUE (universe,position),
  FOREIGN KEY (universe,filter_value) REFERENCES adventure_discovery_disciplines(universe,discipline),
  CHECK ((filter='discipline')=(filter_value IS NOT NULL))
);

CREATE TABLE adventure_discovery_guides (
  universe text NOT NULL REFERENCES adventure_discovery_pages(universe),
  article_id uuid NOT NULL REFERENCES adventure_articles(id),
  position integer NOT NULL CHECK (position >= 0),
  PRIMARY KEY (universe,article_id),
  UNIQUE (universe,position)
);

CREATE TABLE adventure_content_guides (
  content_id uuid NOT NULL REFERENCES adventure_content(id),
  article_id uuid NOT NULL REFERENCES adventure_articles(id),
  position integer NOT NULL CHECK (position >= 0),
  PRIMARY KEY (content_id,article_id),
  UNIQUE (content_id,position)
);

CREATE TABLE adventure_content_tips (
  content_id uuid NOT NULL REFERENCES adventure_content(id),
  tip_id uuid NOT NULL REFERENCES adventure_daily_tips(id),
  position integer NOT NULL CHECK (position >= 0),
  PRIMARY KEY (content_id,tip_id),
  UNIQUE (content_id,position)
);

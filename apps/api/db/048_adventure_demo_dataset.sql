ALTER TABLE adventure_content
  DROP CONSTRAINT adventure_content_kind_check,
  ADD CONSTRAINT adventure_content_kind_check
    CHECK (kind IN ('destination','route','experience','article','season')),
  ADD COLUMN dataset text CHECK (dataset IS NULL OR is_demo);

ALTER TABLE adventure_sessions ADD COLUMN demo_event boolean NOT NULL DEFAULT false;

-- Production consumers, including intake, continue to use adventure_public_content.
-- This read-only projection is enabled only by the guarded application configuration.
CREATE FUNCTION adventure_web_content(local_demo boolean)
RETURNS SETOF adventure_content
LANGUAGE sql STABLE AS $$
  SELECT c FROM adventure_public_content p JOIN adventure_content c ON c.id = p.id
  UNION ALL
  SELECT c FROM adventure_content c
  WHERE local_demo AND c.is_demo AND c.dataset = 'adventure-demo-v1' AND c.publication = 'published'
$$;

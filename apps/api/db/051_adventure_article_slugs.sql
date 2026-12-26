-- A single namespace for current and retired slugs. Aliases point to the
-- article identity even after subsequent renames.
CREATE TABLE adventure_article_slugs (
  slug text PRIMARY KEY,
  article_id uuid NOT NULL REFERENCES adventure_articles(id),
  registered_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX adventure_article_slugs_id ON adventure_article_slugs(article_id);
INSERT INTO adventure_article_slugs(slug,article_id,registered_at)
SELECT slug,id,created_at FROM adventure_articles;
CREATE FUNCTION register_adventure_article_slug() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO adventure_article_slugs(slug,article_id) VALUES(NEW.slug,NEW.id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER adventure_article_slug_registration AFTER INSERT OR UPDATE OF slug ON adventure_articles
  FOR EACH ROW EXECUTE FUNCTION register_adventure_article_slug();
ALTER TABLE adventure_article_revisions ADD COLUMN proposed_slug text;

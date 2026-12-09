ALTER TABLE products ADD COLUMN presentation jsonb NOT NULL DEFAULT '{}';
CREATE TABLE product_media_uploads (
  id uuid PRIMARY KEY, product_id uuid NOT NULL REFERENCES products(id),
  actor_id uuid NOT NULL REFERENCES staff_accounts(id), filename text NOT NULL,
  mime text NOT NULL, bytes integer NOT NULL, bucket text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz,
  width integer, height integer, checksum text, object_key text UNIQUE
);
CREATE INDEX product_media_owner ON product_media_uploads(product_id);
-- Preserve the existing demonstration description banner from the public template.
UPDATE products SET presentation = jsonb_build_object('banner','hero/moto-hero.webp')
WHERE is_demo AND slug='airoh-commander-2';

ALTER TABLE products ADD COLUMN first_published_at timestamptz(3);

UPDATE products
SET first_published_at=published_at
WHERE published_at IS NOT NULL;

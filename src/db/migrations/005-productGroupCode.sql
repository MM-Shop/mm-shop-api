-- Adds a human-readable, admin-supplied identifier ("ID" in the admin UI).
-- Distinct from the UUID primary key; lets the business reference a group by a
-- short code (e.g. on internal docs, packing slips). Required + unique.

ALTER TABLE product_groups
  ADD COLUMN code VARCHAR(60);

-- Backfill existing rows from the slug so the NOT NULL + UNIQUE constraints hold.
-- Slugs are already unique and url-safe; uppercasing gives a SKU-shaped string.
UPDATE product_groups SET code = UPPER(slug) WHERE code IS NULL;

ALTER TABLE product_groups
  ALTER COLUMN code SET NOT NULL,
  ADD CONSTRAINT product_groups_code_key UNIQUE (code);

CREATE INDEX idx_product_groups_code ON product_groups(code);

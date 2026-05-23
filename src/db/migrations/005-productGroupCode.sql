-- Adds a human-readable, admin-supplied identifier ("ID" in the admin UI).
-- Distinct from the UUID primary key. The business uses this short code
-- internally (packing slips, vendor sheets, etc). Required and unique.

ALTER TABLE product_groups
  ADD COLUMN code VARCHAR(60);

-- Backfill existing rows from the slug so NOT NULL and UNIQUE hold.
-- Slugs are already unique and url-safe, so UPPER(slug) gives a SKU-shaped value.
UPDATE product_groups SET code = UPPER(slug) WHERE code IS NULL;

ALTER TABLE product_groups
  ALTER COLUMN code SET NOT NULL,
  ADD CONSTRAINT product_groups_code_key UNIQUE (code);

CREATE INDEX idx_product_groups_code ON product_groups(code);

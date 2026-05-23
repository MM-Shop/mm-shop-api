-- Adds an active flag to product groups. The storefront hides inactive groups
-- from the catalog, the home feed, and the detail endpoint. Defaults to true
-- so existing rows stay visible.

ALTER TABLE product_groups
  ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX idx_product_groups_is_active
  ON product_groups(is_active)
  WHERE is_active = TRUE;

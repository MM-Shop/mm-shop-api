-- Adds a "show on home" flag to product groups. The storefront home page
-- fetches the subset where this column is true. Defaults to false so newly
-- created products are not promoted automatically.

ALTER TABLE product_groups
  ADD COLUMN show_on_home BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX idx_product_groups_show_on_home
  ON product_groups(show_on_home)
  WHERE show_on_home = TRUE;

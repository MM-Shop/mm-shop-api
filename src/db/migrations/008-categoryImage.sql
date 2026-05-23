-- Adds an optional cover image to categories. Stored as the /uploads URL
-- returned by storageService. Nullable so existing rows stay unchanged.

ALTER TABLE categories
  ADD COLUMN image_url TEXT;

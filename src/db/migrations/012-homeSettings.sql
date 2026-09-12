-- Home page presentation settings. A single row — the boolean primary key plus
-- the CHECK constraint make a second row impossible, so services can always
-- read and write "the" row without carrying an id around.
--
-- hero_image_url holds the /uploads URL returned by storageService, or NULL
-- when no hero has been uploaded yet. The storefront used to ship a desktop
-- image, a mobile image and an overlaid logo as static files - all three are
-- replaced by this one image.
--
-- Note: the migration runner splits files on semicolons, so keep them out of
-- comments.

CREATE TABLE home_settings (
  id             BOOLEAN PRIMARY KEY DEFAULT TRUE,
  hero_image_url TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT home_settings_singleton CHECK (id)
);

INSERT INTO home_settings (id, hero_image_url) VALUES (TRUE, NULL)

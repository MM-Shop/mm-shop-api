-- Category translations
CREATE TABLE category_translations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  locale      VARCHAR(10) NOT NULL,
  name        VARCHAR(255) NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category_id, locale)
);
CREATE INDEX idx_cat_translations_category_id ON category_translations(category_id);
CREATE INDEX idx_cat_translations_locale      ON category_translations(locale);

-- Product-group translations
CREATE TABLE product_group_translations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_group_id UUID NOT NULL REFERENCES product_groups(id) ON DELETE CASCADE,
  locale           VARCHAR(10) NOT NULL,
  name             VARCHAR(255) NOT NULL,
  description      TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_group_id, locale)
);
CREATE INDEX idx_pg_translations_group_id ON product_group_translations(product_group_id);
CREATE INDEX idx_pg_translations_locale   ON product_group_translations(locale);

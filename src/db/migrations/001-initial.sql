CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Migration tracking
CREATE TABLE IF NOT EXISTS schema_migrations (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Categories (self-referencing tree)
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_categories_parent_id ON categories(parent_id);
CREATE INDEX idx_categories_slug ON categories(slug);

-- Criteria definitions
CREATE TABLE criteria_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  value_type VARCHAR(50) NOT NULL CHECK (value_type IN ('string', 'number', 'color', 'boolean')),
  value_config JSONB NOT NULL DEFAULT '{}',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Product groups
CREATE TABLE product_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_product_groups_category_id ON product_groups(category_id);
CREATE INDEX idx_product_groups_slug ON product_groups(slug);

-- Product group criteria
CREATE TABLE product_group_criteria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_group_id UUID NOT NULL REFERENCES product_groups(id) ON DELETE CASCADE,
  criteria_definition_id UUID NOT NULL REFERENCES criteria_definitions(id) ON DELETE RESTRICT,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE(product_group_id, criteria_definition_id)
);

CREATE INDEX idx_product_group_criteria_group_id ON product_group_criteria(product_group_id);

-- Products (variants)
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_group_id UUID NOT NULL REFERENCES product_groups(id) ON DELETE CASCADE,
  sku VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  stock_qty INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_product_group_id ON products(product_group_id);
CREATE INDEX idx_products_group_active ON products(product_group_id, is_active) WHERE is_active = TRUE;

-- Product criteria values
CREATE TABLE product_criteria_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  criteria_definition_id UUID NOT NULL REFERENCES criteria_definitions(id) ON DELETE RESTRICT,
  value JSONB NOT NULL,
  UNIQUE(product_id, criteria_definition_id)
);

CREATE INDEX idx_product_criteria_values_product_id ON product_criteria_values(product_id);
CREATE INDEX idx_product_criteria_values_criteria_id ON product_criteria_values(criteria_definition_id);
CREATE INDEX idx_product_criteria_values_value ON product_criteria_values USING GIN(value);

-- View: full product with group, category, and aggregated criteria
CREATE OR REPLACE VIEW v_product_full AS
SELECT
  p.id,
  p.sku,
  p.name,
  p.price,
  p.stock_qty,
  p.is_active,
  p.product_group_id,
  pg.name AS group_name,
  pg.slug AS group_slug,
  pg.description AS group_description,
  pg.category_id,
  c.name AS category_name,
  c.slug AS category_slug,
  COALESCE(
    jsonb_object_agg(
      cd.slug,
      jsonb_build_object(
        'definitionId', cd.id,
        'name', cd.name,
        'valueType', cd.value_type,
        'value', pcv.value
      )
    ) FILTER (WHERE cd.slug IS NOT NULL),
    '{}'::jsonb
  ) AS criteria
FROM products p
JOIN product_groups pg ON pg.id = p.product_group_id
JOIN categories c ON c.id = pg.category_id
LEFT JOIN product_criteria_values pcv ON pcv.product_id = p.id
LEFT JOIN criteria_definitions cd ON cd.id = pcv.criteria_definition_id
GROUP BY p.id, p.sku, p.name, p.price, p.stock_qty, p.is_active,
         p.product_group_id, pg.name, pg.slug, pg.description,
         pg.category_id, c.name, c.slug;

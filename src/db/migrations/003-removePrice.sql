-- Drop price column from products. The v_product_full view references p.price
-- so we have to drop and recreate it.

DROP VIEW IF EXISTS v_product_full;

ALTER TABLE products DROP COLUMN IF EXISTS price;

CREATE OR REPLACE VIEW v_product_full AS
SELECT
  p.id,
  p.sku,
  p.name,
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
GROUP BY p.id, p.sku, p.name, p.stock_qty, p.is_active,
         p.product_group_id, pg.name, pg.slug, pg.description,
         pg.category_id, c.name, c.slug;

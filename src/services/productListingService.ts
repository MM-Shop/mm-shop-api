import { createSqlTag, type DatabasePool } from 'slonik';
import {
  listingEntrySchema,
  listingCountSchema,
  productGroupDetailCriteriaSchema,
  productVariantSchema,
  productGroupRowSchema,
  productGroupTranslationRowSchema,
} from '../schemas/productSchema.js';
import { categoryRowSchema, categoryTranslationRowSchema } from '../schemas/categorySchema.js';

const sql = createSqlTag({});

export async function getProductListings(
  pool: DatabasePool,
  params: { category?: string; page?: number; perPage?: number; onlyShowOnHome?: boolean; locale?: string }
) {
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  const offset = (page - 1) * perPage;
  const locale = params.locale ?? 'en';

  const categoryFilter = params.category
    ? sql.fragment`AND c.slug = ${params.category}`
    : sql.fragment``;

  const homeFilter = params.onlyShowOnHome
    ? sql.fragment`AND pg.show_on_home = TRUE`
    : sql.fragment``;

  const rows = await pool.any(
    sql.type(listingEntrySchema)`
      SELECT
        pg.id AS group_id,
        COALESCE(pgt.name, pg.name) AS group_name,
        pg.name AS group_name_original,
        pg.slug AS group_slug,
        c.id AS category_id,
        COALESCE(ct.name, c.name) AS category_name,
        c.slug AS category_slug,
        COUNT(DISTINCT p.id)::int AS variant_count,
        COALESCE(
          jsonb_object_agg(
            DISTINCT cd.slug,
            COALESCE(
              (
                SELECT jsonb_agg(DISTINCT pcv2.value)
                FROM product_criteria_values pcv2
                JOIN products p2 ON p2.id = pcv2.product_id AND p2.is_active = TRUE
                WHERE pcv2.criteria_definition_id = cd.id
                  AND p2.product_group_id = pg.id
              ),
              '[]'::jsonb
            )
          ) FILTER (WHERE cd.slug IS NOT NULL),
          '{}'::jsonb
        ) AS available_criteria,
        (
          SELECT pi.url
          FROM product_images pi
          JOIN products p3 ON p3.id = pi.product_id AND p3.is_active = TRUE
          WHERE p3.product_group_id = pg.id
          ORDER BY p3.created_at ASC, pi.sort_order ASC
          LIMIT 1
        ) AS primary_image_url
      FROM product_groups pg
      JOIN categories c ON c.id = pg.category_id
      LEFT JOIN product_group_translations pgt ON pgt.product_group_id = pg.id AND pgt.locale = ${locale}
      LEFT JOIN category_translations ct ON ct.category_id = c.id AND ct.locale = ${locale}
      LEFT JOIN products p ON p.product_group_id = pg.id AND p.is_active = TRUE
      LEFT JOIN product_group_criteria pgc ON pgc.product_group_id = pg.id
      LEFT JOIN criteria_definitions cd ON cd.id = pgc.criteria_definition_id
      WHERE pg.is_active = TRUE ${categoryFilter} ${homeFilter}
      GROUP BY pg.id, pg.name, pgt.name, pg.slug, c.id, c.name, ct.name, c.slug
      ORDER BY pg.name
      LIMIT ${perPage} OFFSET ${offset}
    `
  );

  const countResult = await pool.one(
    sql.type(listingCountSchema)`
      SELECT COUNT(DISTINCT pg.id)::int AS total
      FROM product_groups pg
      JOIN categories c ON c.id = pg.category_id
      WHERE pg.is_active = TRUE ${categoryFilter} ${homeFilter}
    `
  );

  return {
    data: rows.map((row) => ({
      groupId: row.group_id,
      groupName: row.group_name,
      groupNameOriginal: row.group_name_original,
      groupSlug: row.group_slug,
      categoryId: row.category_id,
      categoryName: row.category_name,
      categorySlug: row.category_slug,
      variantCount: row.variant_count,
      availableCriteria: row.available_criteria,
      primaryImageUrl: row.primary_image_url,
    })),
    pagination: {
      page,
      perPage,
      total: countResult.total,
      totalPages: Math.ceil(countResult.total / perPage),
    },
  };
}

export async function getProductGroupBySlug(pool: DatabasePool, slug: string, locale = 'en') {
  const group = await pool.one(
    sql.type(productGroupRowSchema)`
      SELECT * FROM product_groups WHERE slug = ${slug} AND is_active = TRUE
    `
  );

  const translatedGroup = await pool.maybeOne(
    sql.type(productGroupTranslationRowSchema)`
      SELECT * FROM product_group_translations
      WHERE product_group_id = ${group.id} AND locale = ${locale}
    `
  );

  const category = await pool.one(
    sql.type(categoryRowSchema)`SELECT * FROM categories WHERE id = ${group.category_id}`
  );

  const translatedCategory = await pool.maybeOne(
    sql.type(categoryTranslationRowSchema)`
      SELECT * FROM category_translations
      WHERE category_id = ${category.id} AND locale = ${locale}
    `
  );

  const criteriaConfig = await pool.any(
    sql.type(productGroupDetailCriteriaSchema)`
      SELECT
        pgc.id,
        pgc.criteria_definition_id,
        COALESCE(cdt.name, cd.name) AS name,
        cd.slug,
        cd.value_type,
        cd.value_config,
        pgc.sort_order
      FROM product_group_criteria pgc
      JOIN criteria_definitions cd ON cd.id = pgc.criteria_definition_id
      LEFT JOIN criteria_definition_translations cdt ON cdt.criteria_definition_id = cd.id AND cdt.locale = ${locale}
      WHERE pgc.product_group_id = ${group.id}
      ORDER BY pgc.sort_order
    `
  );

  const variants = await pool.any(
    sql.type(productVariantSchema)`
      SELECT
        p.id,
        p.sku,
        p.name,
        p.stock_qty,
        p.is_active,
        COALESCE(
          jsonb_object_agg(
            cd.slug,
            pcv.value
          ) FILTER (WHERE cd.slug IS NOT NULL),
          '{}'::jsonb
        ) AS criteria,
        COALESCE(
          (
            SELECT jsonb_agg(jsonb_build_object('id', pi.id, 'url', pi.url, 'sort_order', pi.sort_order) ORDER BY pi.sort_order)
            FROM product_images pi
            WHERE pi.product_id = p.id
          ),
          '[]'::jsonb
        ) AS images
      FROM products p
      LEFT JOIN product_criteria_values pcv ON pcv.product_id = p.id
      LEFT JOIN criteria_definitions cd ON cd.id = pcv.criteria_definition_id
      WHERE p.product_group_id = ${group.id} AND p.is_active = TRUE
      GROUP BY p.id, p.sku, p.name, p.stock_qty, p.is_active
      ORDER BY p.name
    `
  );

  return {
    id: group.id,
    name: translatedGroup?.name ?? group.name,
    slug: group.slug,
    description: translatedGroup?.description ?? group.description,
    category: {
      id: category.id,
      name: translatedCategory?.name ?? category.name,
      slug: category.slug,
    },
    criteriaConfig: criteriaConfig.map((c) => ({
      slug: c.slug,
      name: c.name,
      valueType: c.value_type,
      valueConfig: c.value_config,
    })),
    variants: variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name,
      stockQty: v.stock_qty,
      isActive: v.is_active,
      criteria: v.criteria,
      images: v.images,
    })),
  };
}

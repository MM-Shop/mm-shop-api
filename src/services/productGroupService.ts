import { createSqlTag, type DatabasePool } from 'slonik';
import {
  productGroupRowSchema,
  productGroupListRowSchema,
  productGroupCriteriaRowSchema,
  productGroupDetailCriteriaSchema,
  productVariantSchema,
  productGroupTranslationRowSchema,
} from '../schemas/productSchema.js';

const sql = createSqlTag({});

export async function createProductGroup(
  pool: DatabasePool,
  data: {
    categoryId: string;
    name: string;
    slug: string;
    code: string;
    description?: string | null;
    showOnHome?: boolean;
    isActive?: boolean;
    criteriaIds?: string[];
  }
) {
  return pool.transaction(async (tx) => {
    const group = await tx.one(
      sql.type(productGroupRowSchema)`
        INSERT INTO product_groups (category_id, name, slug, code, description, show_on_home, is_active)
        VALUES (
          ${data.categoryId},
          ${data.name},
          ${data.slug},
          ${data.code},
          ${data.description ?? null},
          ${data.showOnHome ?? false},
          ${data.isActive ?? true}
        )
        RETURNING *
      `
    );

    if (data.criteriaIds?.length) {
      for (let i = 0; i < data.criteriaIds.length; i++) {
        await tx.query(sql.unsafe`
          INSERT INTO product_group_criteria (product_group_id, criteria_definition_id, sort_order)
          VALUES (${group.id}, ${data.criteriaIds[i]}, ${i})
        `);
      }
    }

    return group;
  });
}

export async function listProductGroups(pool: DatabasePool) {
  // cover_image_url = first image of the first variant (by name) of each group, if any.
  return pool.any(
    sql.type(productGroupListRowSchema)`
      SELECT
        pg.*,
        (
          SELECT pi.url
          FROM products p
          JOIN product_images pi ON pi.product_id = p.id
          WHERE p.product_group_id = pg.id
          ORDER BY p.name, pi.sort_order
          LIMIT 1
        ) AS cover_image_url
      FROM product_groups pg
      ORDER BY pg.name
    `
  );
}

export async function getProductGroup(pool: DatabasePool, id: string) {
  const group = await pool.one(
    sql.type(productGroupRowSchema)`SELECT * FROM product_groups WHERE id = ${id}`
  );

  const criteriaConfig = await pool.any(
    sql.type(productGroupDetailCriteriaSchema)`
      SELECT
        pgc.id,
        pgc.criteria_definition_id,
        cd.name,
        cd.slug,
        cd.value_type,
        cd.value_config,
        pgc.sort_order
      FROM product_group_criteria pgc
      JOIN criteria_definitions cd ON cd.id = pgc.criteria_definition_id
      WHERE pgc.product_group_id = ${id}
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
      WHERE p.product_group_id = ${id}
      GROUP BY p.id, p.sku, p.name, p.stock_qty, p.is_active
      ORDER BY p.name
    `
  );

  return { group, criteriaConfig, variants };
}

export async function updateProductGroup(
  pool: DatabasePool,
  id: string,
  data: {
    categoryId?: string;
    name?: string;
    slug?: string;
    code?: string;
    description?: string | null;
    showOnHome?: boolean;
    isActive?: boolean;
  }
) {
  const existing = await pool.one(
    sql.type(productGroupRowSchema)`SELECT * FROM product_groups WHERE id = ${id}`
  );

  return pool.one(
    sql.type(productGroupRowSchema)`
      UPDATE product_groups SET
        category_id = ${data.categoryId ?? existing.category_id},
        name = ${data.name ?? existing.name},
        slug = ${data.slug ?? existing.slug},
        code = ${data.code ?? existing.code},
        description = ${data.description !== undefined ? data.description : existing.description},
        show_on_home = ${data.showOnHome ?? existing.show_on_home},
        is_active = ${data.isActive ?? existing.is_active},
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `
  );
}

export async function deleteProductGroup(pool: DatabasePool, id: string) {
  await pool.one(
    sql.type(productGroupRowSchema)`SELECT * FROM product_groups WHERE id = ${id}`
  );
  await pool.query(sql.unsafe`DELETE FROM product_groups WHERE id = ${id}`);
}

export async function listProductGroupTranslations(pool: DatabasePool, groupId: string) {
  return pool.any(
    sql.type(productGroupTranslationRowSchema)`
      SELECT * FROM product_group_translations
      WHERE product_group_id = ${groupId}
      ORDER BY locale
    `
  );
}

export async function upsertProductGroupTranslation(
  pool: DatabasePool,
  groupId: string,
  locale: string,
  name: string,
  description?: string | null,
) {
  return pool.one(
    sql.type(productGroupTranslationRowSchema)`
      INSERT INTO product_group_translations (product_group_id, locale, name, description)
      VALUES (${groupId}, ${locale}, ${name}, ${description ?? null})
      ON CONFLICT (product_group_id, locale) DO UPDATE
        SET name = EXCLUDED.name, description = EXCLUDED.description, updated_at = NOW()
      RETURNING *
    `
  );
}

export async function deleteProductGroupTranslation(
  pool: DatabasePool,
  groupId: string,
  locale: string,
) {
  await pool.query(
    sql.unsafe`
      DELETE FROM product_group_translations
      WHERE product_group_id = ${groupId} AND locale = ${locale}
    `
  );
}

export async function updateGroupCriteria(
  pool: DatabasePool,
  groupId: string,
  criteria: Array<{ criteriaDefinitionId: string; sortOrder?: number }>
) {
  await pool.one(
    sql.type(productGroupRowSchema)`SELECT * FROM product_groups WHERE id = ${groupId}`
  );

  return pool.transaction(async (tx) => {
    await tx.query(sql.unsafe`
      DELETE FROM product_group_criteria WHERE product_group_id = ${groupId}
    `);

    for (let i = 0; i < criteria.length; i++) {
      const c = criteria[i];
      await tx.query(sql.unsafe`
        INSERT INTO product_group_criteria (product_group_id, criteria_definition_id, sort_order)
        VALUES (${groupId}, ${c.criteriaDefinitionId}, ${c.sortOrder ?? i})
      `);
    }

    return tx.any(
      sql.type(productGroupCriteriaRowSchema)`
        SELECT * FROM product_group_criteria
        WHERE product_group_id = ${groupId}
        ORDER BY sort_order
      `
    );
  });
}

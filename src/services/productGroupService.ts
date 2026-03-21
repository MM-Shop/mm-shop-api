import { createSqlTag, type DatabasePool } from 'slonik';
import {
  productGroupRowSchema,
  productGroupCriteriaRowSchema,
  productGroupDetailCriteriaSchema,
  productVariantSchema,
} from '../schemas/productSchema.js';

const sql = createSqlTag({});

export async function createProductGroup(
  pool: DatabasePool,
  data: {
    categoryId: string;
    name: string;
    slug: string;
    description?: string | null;
    criteriaIds?: string[];
  }
) {
  return pool.transaction(async (tx) => {
    const group = await tx.one(
      sql.type(productGroupRowSchema)`
        INSERT INTO product_groups (category_id, name, slug, description)
        VALUES (${data.categoryId}, ${data.name}, ${data.slug}, ${data.description ?? null})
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
  return pool.any(
    sql.type(productGroupRowSchema)`
      SELECT * FROM product_groups ORDER BY name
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
        p.price,
        p.stock_qty,
        p.is_active,
        COALESCE(
          jsonb_object_agg(
            cd.slug,
            pcv.value
          ) FILTER (WHERE cd.slug IS NOT NULL),
          '{}'::jsonb
        ) AS criteria
      FROM products p
      LEFT JOIN product_criteria_values pcv ON pcv.product_id = p.id
      LEFT JOIN criteria_definitions cd ON cd.id = pcv.criteria_definition_id
      WHERE p.product_group_id = ${id}
      GROUP BY p.id, p.sku, p.name, p.price, p.stock_qty, p.is_active
      ORDER BY p.name
    `
  );

  return { group, criteriaConfig, variants };
}

export async function updateProductGroup(
  pool: DatabasePool,
  id: string,
  data: { categoryId?: string; name?: string; slug?: string; description?: string | null }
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
        description = ${data.description !== undefined ? data.description : existing.description},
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

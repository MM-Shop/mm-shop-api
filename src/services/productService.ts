import { createSqlTag, type DatabasePool } from 'slonik';
import type { SerializableValue } from '@slonik/sql-tag';
import { productRowSchema, productVariantSchema } from '../schemas/productSchema.js';

const sql = createSqlTag({});

export async function createProduct(
  pool: DatabasePool,
  data: {
    productGroupId: string;
    sku: string;
    name: string;
    stockQty?: number;
    isActive?: boolean;
    criteriaValues?: Array<{ criteriaDefinitionId: string; value: Record<string, unknown> }>;
  }
) {
  return pool.transaction(async (tx) => {
    const product = await tx.one(
      sql.type(productRowSchema)`
        INSERT INTO products (product_group_id, sku, name, stock_qty, is_active)
        VALUES (
          ${data.productGroupId},
          ${data.sku},
          ${data.name},
          ${data.stockQty ?? 0},
          ${data.isActive ?? true}
        )
        RETURNING *
      `
    );

    if (data.criteriaValues?.length) {
      for (const cv of data.criteriaValues) {
        await tx.query(sql.unsafe`
          INSERT INTO product_criteria_values (product_id, criteria_definition_id, value)
          VALUES (${product.id}, ${cv.criteriaDefinitionId}, ${sql.jsonb(cv.value as SerializableValue)})
        `);
      }
    }

    return product;
  });
}

export async function listProducts(pool: DatabasePool, groupId: string) {
  return pool.any(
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
      WHERE p.product_group_id = ${groupId}
      GROUP BY p.id, p.sku, p.name, p.stock_qty, p.is_active
      ORDER BY p.name
    `
  );
}

export async function updateProduct(
  pool: DatabasePool,
  id: string,
  data: {
    sku?: string;
    name?: string;
    stockQty?: number;
    isActive?: boolean;
    criteriaValues?: Array<{ criteriaDefinitionId: string; value: Record<string, unknown> }>;
  }
) {
  return pool.transaction(async (tx) => {
    const existing = await tx.one(
      sql.type(productRowSchema)`SELECT * FROM products WHERE id = ${id}`
    );

    const product = await tx.one(
      sql.type(productRowSchema)`
        UPDATE products SET
          sku = ${data.sku ?? existing.sku},
          name = ${data.name ?? existing.name},
          stock_qty = ${data.stockQty ?? existing.stock_qty},
          is_active = ${data.isActive ?? existing.is_active},
          updated_at = NOW()
        WHERE id = ${id}
        RETURNING *
      `
    );

    if (data.criteriaValues) {
      await tx.query(sql.unsafe`DELETE FROM product_criteria_values WHERE product_id = ${id}`);
      for (const cv of data.criteriaValues) {
        await tx.query(sql.unsafe`
          INSERT INTO product_criteria_values (product_id, criteria_definition_id, value)
          VALUES (${id}, ${cv.criteriaDefinitionId}, ${sql.jsonb(cv.value as SerializableValue)})
        `);
      }
    }

    return product;
  });
}

export async function deleteProduct(pool: DatabasePool, id: string) {
  await pool.one(
    sql.type(productRowSchema)`SELECT * FROM products WHERE id = ${id}`
  );
  await pool.query(sql.unsafe`DELETE FROM products WHERE id = ${id}`);
}

import { createSqlTag, type DatabasePool } from 'slonik';
import { z } from 'zod';
import { deleteByUrl } from './storageService.js';

const sql = createSqlTag({});

export const productImageRowSchema = z.object({
  id: z.string(),
  product_id: z.string(),
  url: z.string(),
  alt: z.string().nullable(),
  sort_order: z.number(),
  created_at: z.string(),
});

export type ProductImageRow = z.infer<typeof productImageRowSchema>;

export const MAX_IMAGES_PER_PRODUCT = 6;

export async function listImages(pool: DatabasePool, productId: string) {
  return pool.any(
    sql.type(productImageRowSchema)`
      SELECT * FROM product_images
      WHERE product_id = ${productId}
      ORDER BY sort_order, created_at
    `,
  );
}

export async function countImages(pool: DatabasePool, productId: string): Promise<number> {
  const row = await pool.one(
    sql.type(z.object({ c: z.number() }))`
      SELECT COUNT(*)::int AS c FROM product_images WHERE product_id = ${productId}
    `,
  );
  return row.c;
}

export async function appendImages(
  pool: DatabasePool,
  productId: string,
  files: { url: string; alt?: string | null }[],
): Promise<ProductImageRow[]> {
  if (files.length === 0) return [];
  return pool.transaction(async (tx) => {
    const startOrder = await tx.oneFirst(
      sql.type(z.object({ next: z.number() }))`
        SELECT COALESCE(MAX(sort_order) + 1, 0)::int AS next
        FROM product_images
        WHERE product_id = ${productId}
      `,
    );
    const inserted: ProductImageRow[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const row = await tx.one(
        sql.type(productImageRowSchema)`
          INSERT INTO product_images (product_id, url, alt, sort_order)
          VALUES (${productId}, ${f.url}, ${f.alt ?? null}, ${(startOrder as number) + i})
          RETURNING *
        `,
      );
      inserted.push(row);
    }
    return inserted;
  });
}

export async function deleteImage(pool: DatabasePool, imageId: string): Promise<void> {
  const row = await pool.one(
    sql.type(productImageRowSchema)`SELECT * FROM product_images WHERE id = ${imageId}`,
  );
  await pool.transaction(async (tx) => {
    await tx.query(sql.unsafe`DELETE FROM product_images WHERE id = ${imageId}`);
    // Re-pack sort_order so it stays contiguous (0..N-1).
    await tx.query(sql.unsafe`
      WITH ordered AS (
        SELECT id, ROW_NUMBER() OVER (ORDER BY sort_order, created_at) - 1 AS new_order
        FROM product_images
        WHERE product_id = ${row.product_id}
      )
      UPDATE product_images p SET sort_order = o.new_order
      FROM ordered o
      WHERE p.id = o.id AND p.sort_order <> o.new_order
    `);
  });
  // Best-effort delete from storage; never fail the request if the file is gone.
  try {
    await deleteByUrl(row.url);
  } catch {
    /* swallow */
  }
}

export async function reorderImages(
  pool: DatabasePool,
  productId: string,
  ids: string[],
): Promise<ProductImageRow[]> {
  return pool.transaction(async (tx) => {
    // Verify every id belongs to this product.
    const existing = await tx.any(
      sql.type(productImageRowSchema)`
        SELECT * FROM product_images WHERE product_id = ${productId}
      `,
    );
    const byId = new Map(existing.map((r) => [r.id, r]));
    if (ids.length !== existing.length || ids.some((id) => !byId.has(id))) {
      throw new Error('Image id list does not match this product');
    }
    for (let i = 0; i < ids.length; i++) {
      await tx.query(sql.unsafe`
        UPDATE product_images SET sort_order = ${i} WHERE id = ${ids[i]}
      `);
    }
    const rows = await tx.any(
      sql.type(productImageRowSchema)`
        SELECT * FROM product_images
        WHERE product_id = ${productId}
        ORDER BY sort_order
      `,
    );
    return [...rows];
  });
}

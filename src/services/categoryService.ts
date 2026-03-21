import { createSqlTag, type DatabasePool } from 'slonik';
import { categoryRowSchema } from '../schemas/categorySchema.js';

const sql = createSqlTag({});

export async function createCategory(
  pool: DatabasePool,
  data: { name: string; slug: string; parentId?: string | null; sortOrder?: number }
) {
  return pool.one(
    sql.type(categoryRowSchema)`
      INSERT INTO categories (name, slug, parent_id, sort_order)
      VALUES (${data.name}, ${data.slug}, ${data.parentId ?? null}, ${data.sortOrder ?? 0})
      RETURNING *
    `
  );
}

export async function listCategories(pool: DatabasePool) {
  return pool.any(
    sql.type(categoryRowSchema)`
      SELECT * FROM categories ORDER BY sort_order, name
    `
  );
}

export async function updateCategory(
  pool: DatabasePool,
  id: string,
  data: { name?: string; slug?: string; parentId?: string | null; sortOrder?: number }
) {
  const existing = await pool.one(
    sql.type(categoryRowSchema)`SELECT * FROM categories WHERE id = ${id}`
  );

  return pool.one(
    sql.type(categoryRowSchema)`
      UPDATE categories SET
        name = ${data.name ?? existing.name},
        slug = ${data.slug ?? existing.slug},
        parent_id = ${data.parentId !== undefined ? data.parentId : existing.parent_id},
        sort_order = ${data.sortOrder ?? existing.sort_order},
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `
  );
}

export async function deleteCategory(pool: DatabasePool, id: string) {
  await pool.one(
    sql.type(categoryRowSchema)`SELECT * FROM categories WHERE id = ${id}`
  );
  await pool.query(sql.unsafe`DELETE FROM categories WHERE id = ${id}`);
}

interface CategoryTreeNode {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  sortOrder: number;
  children: CategoryTreeNode[];
}

export function buildCategoryTree(
  rows: ReadonlyArray<{ id: string; parent_id: string | null; name: string; slug: string; sort_order: number }>
): CategoryTreeNode[] {
  const nodeMap = new Map<string, CategoryTreeNode>();
  const roots: CategoryTreeNode[] = [];

  for (const row of rows) {
    nodeMap.set(row.id, {
      id: row.id,
      parentId: row.parent_id,
      name: row.name,
      slug: row.slug,
      sortOrder: row.sort_order,
      children: [],
    });
  }

  for (const node of nodeMap.values()) {
    if (node.parentId && nodeMap.has(node.parentId)) {
      nodeMap.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

import { createSqlTag, type DatabasePool } from 'slonik';
import type { SerializableValue } from '@slonik/sql-tag';
import { criteriaRowSchema, criteriaTranslationRowSchema } from '../schemas/criteriaSchema.js';

const sql = createSqlTag({});

export async function createCriteria(
  pool: DatabasePool,
  data: {
    name: string;
    slug: string;
    valueType: string;
    valueConfig?: Record<string, unknown>;
    sortOrder?: number;
  }
) {
  return pool.one(
    sql.type(criteriaRowSchema)`
      INSERT INTO criteria_definitions (name, slug, value_type, value_config, sort_order)
      VALUES (
        ${data.name},
        ${data.slug},
        ${data.valueType},
        ${sql.jsonb((data.valueConfig ?? {}) as SerializableValue)},
        ${data.sortOrder ?? 0}
      )
      RETURNING *
    `
  );
}

export async function listCriteria(pool: DatabasePool) {
  return pool.any(
    sql.type(criteriaRowSchema)`
      SELECT * FROM criteria_definitions ORDER BY sort_order, name
    `
  );
}

export async function updateCriteria(
  pool: DatabasePool,
  id: string,
  data: {
    name?: string;
    slug?: string;
    valueType?: string;
    valueConfig?: Record<string, unknown>;
    sortOrder?: number;
  }
) {
  const existing = await pool.one(
    sql.type(criteriaRowSchema)`SELECT * FROM criteria_definitions WHERE id = ${id}`
  );

  return pool.one(
    sql.type(criteriaRowSchema)`
      UPDATE criteria_definitions SET
        name = ${data.name ?? existing.name},
        slug = ${data.slug ?? existing.slug},
        value_type = ${data.valueType ?? existing.value_type},
        value_config = ${sql.jsonb((data.valueConfig ?? existing.value_config) as SerializableValue)},
        sort_order = ${data.sortOrder ?? existing.sort_order},
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `
  );
}

export async function deleteCriteria(pool: DatabasePool, id: string) {
  await pool.one(
    sql.type(criteriaRowSchema)`SELECT * FROM criteria_definitions WHERE id = ${id}`
  );
  await pool.query(sql.unsafe`DELETE FROM criteria_definitions WHERE id = ${id}`);
}

export async function listCriteriaTranslations(pool: DatabasePool, criteriaId: string) {
  return pool.any(
    sql.type(criteriaTranslationRowSchema)`
      SELECT * FROM criteria_definition_translations
      WHERE criteria_definition_id = ${criteriaId}
      ORDER BY locale
    `
  );
}

export async function upsertCriteriaTranslation(
  pool: DatabasePool,
  criteriaId: string,
  locale: string,
  name: string,
) {
  return pool.one(
    sql.type(criteriaTranslationRowSchema)`
      INSERT INTO criteria_definition_translations (criteria_definition_id, locale, name)
      VALUES (${criteriaId}, ${locale}, ${name})
      ON CONFLICT (criteria_definition_id, locale) DO UPDATE
        SET name = EXCLUDED.name, updated_at = NOW()
      RETURNING *
    `
  );
}

export async function deleteCriteriaTranslation(
  pool: DatabasePool,
  criteriaId: string,
  locale: string,
) {
  await pool.query(
    sql.unsafe`
      DELETE FROM criteria_definition_translations
      WHERE criteria_definition_id = ${criteriaId} AND locale = ${locale}
    `
  );
}

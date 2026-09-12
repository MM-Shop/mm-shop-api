import { createSqlTag, type DatabasePool } from 'slonik';
import { homeSettingsRowSchema, type HomeSettingsRow } from '../schemas/homeSettingsSchema.js';
import { deleteByUrl } from './storageService.js';

const sql = createSqlTag({});

export async function getHomeSettings(pool: DatabasePool) {
  const row = await pool.one(
    sql.type(homeSettingsRowSchema)`SELECT * FROM home_settings WHERE id = TRUE`
  );
  return toHomeSettings(row);
}

export async function setHeroImage(pool: DatabasePool, imageUrl: string) {
  const existing = await pool.one(
    sql.type(homeSettingsRowSchema)`SELECT * FROM home_settings WHERE id = TRUE`
  );
  const updated = await pool.one(
    sql.type(homeSettingsRowSchema)`
      UPDATE home_settings SET hero_image_url = ${imageUrl}, updated_at = NOW()
      WHERE id = TRUE
      RETURNING *
    `
  );
  // Drop the previous file (best-effort) only after the row is updated.
  if (existing.hero_image_url && existing.hero_image_url !== imageUrl) {
    await deleteByUrl(existing.hero_image_url).catch(() => undefined);
  }
  return toHomeSettings(updated);
}

export async function clearHeroImage(pool: DatabasePool) {
  const existing = await pool.one(
    sql.type(homeSettingsRowSchema)`SELECT * FROM home_settings WHERE id = TRUE`
  );
  await pool.query(
    sql.unsafe`UPDATE home_settings SET hero_image_url = NULL, updated_at = NOW() WHERE id = TRUE`
  );
  if (existing.hero_image_url) {
    await deleteByUrl(existing.hero_image_url).catch(() => undefined);
  }
}

function toHomeSettings(row: HomeSettingsRow) {
  return {
    heroImageUrl: row.hero_image_url,
    updatedAt: row.updated_at,
  };
}

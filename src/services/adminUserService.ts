import { createSqlTag, type DatabasePool } from 'slonik';
import bcrypt from 'bcryptjs';
import { adminUserRowSchema } from '../schemas/adminUserSchema.js';

const sql = createSqlTag({});

const SALT_ROUNDS = 12;

export async function createAdminUser(
  pool: DatabasePool,
  data: { username: string; password: string; displayName: string }
) {
  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

  const row = await pool.one(
    sql.type(adminUserRowSchema)`
      INSERT INTO admin_users (username, password_hash, display_name)
      VALUES (${data.username}, ${passwordHash}, ${data.displayName})
      RETURNING *
    `
  );

  return omitHash(row);
}

export async function listAdminUsers(pool: DatabasePool) {
  const rows = await pool.any(
    sql.type(adminUserRowSchema)`
      SELECT * FROM admin_users ORDER BY created_at
    `
  );

  return rows.map(omitHash);
}

export async function getAdminUser(pool: DatabasePool, id: string) {
  const row = await pool.one(
    sql.type(adminUserRowSchema)`SELECT * FROM admin_users WHERE id = ${id}`
  );

  return omitHash(row);
}

export async function updateAdminUser(
  pool: DatabasePool,
  id: string,
  data: { username?: string; password?: string; displayName?: string; isActive?: boolean }
) {
  const existing = await pool.one(
    sql.type(adminUserRowSchema)`SELECT * FROM admin_users WHERE id = ${id}`
  );

  const passwordHash = data.password
    ? await bcrypt.hash(data.password, SALT_ROUNDS)
    : existing.password_hash;

  const row = await pool.one(
    sql.type(adminUserRowSchema)`
      UPDATE admin_users SET
        username = ${data.username ?? existing.username},
        password_hash = ${passwordHash},
        display_name = ${data.displayName ?? existing.display_name},
        is_active = ${data.isActive ?? existing.is_active},
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `
  );

  return omitHash(row);
}

export async function deleteAdminUser(pool: DatabasePool, id: string) {
  await pool.one(
    sql.type(adminUserRowSchema)`SELECT * FROM admin_users WHERE id = ${id}`
  );
  await pool.query(sql.unsafe`DELETE FROM admin_users WHERE id = ${id}`);
}

export async function verifyCredentials(pool: DatabasePool, username: string, password: string) {
  const rows = await pool.any(
    sql.type(adminUserRowSchema)`
      SELECT * FROM admin_users WHERE username = ${username} AND is_active = TRUE
    `
  );

  if (rows.length === 0) {
    return null;
  }

  const user = rows[0];
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return null;
  }

  return omitHash(user);
}

function omitHash(row: { id: string; username: string; password_hash: string; display_name: string; is_active: boolean; created_at: string; updated_at: string }) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

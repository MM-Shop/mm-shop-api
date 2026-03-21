import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createPool, createSqlTag } from 'slonik';
import { createPgDriverFactory } from '@slonik/pg-driver';
import { z } from 'zod';

const sql = createSqlTag({});

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), 'migrations');

const migrationRecordSchema = z.object({
  name: z.string(),
});

function rawSql(query: string) {
  const raw = Object.freeze([query]);
  return Object.assign([query], { raw });
}

async function migrate() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const driverFactory = createPgDriverFactory();
  const pool = await createPool(databaseUrl, { driverFactory });

  await pool.connect(async (connection) => {
    await connection.query(sql.unsafe`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const applied = await connection.query(
      sql.type(migrationRecordSchema)`SELECT name FROM schema_migrations ORDER BY id`
    );
    const appliedNames = new Set(applied.rows.map((r) => r.name));

    const files = readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      if (appliedNames.has(file)) {
        console.log(`Migration ${file} already applied, skipping.`);
        continue;
      }

      console.log(`Applying migration: ${file}`);
      const content = readFileSync(join(migrationsDir, file), 'utf-8');

      const filtered = content.replace(
        /CREATE TABLE IF NOT EXISTS schema_migrations[^;]+;/s,
        ''
      );

      const statements = filtered
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      await pool.transaction(async (tx) => {
        for (const statement of statements) {
          await tx.query(sql.unsafe(rawSql(statement)));
        }
        await tx.query(
          sql.unsafe`INSERT INTO schema_migrations (name) VALUES (${file})`
        );
      });

      console.log(`Migration ${file} applied successfully.`);
    }
  });

  await pool.end();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

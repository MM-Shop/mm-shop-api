// One-off: copy local upload files into R2 and rewrite DB image URLs from
// `/uploads/<file>` to `<R2_PUBLIC_URL>/<file>`. Safe to re-run: objects already in
// the bucket with the same size are skipped, and only `/uploads/` URLs are rewritten.
//
//   pnpm uploads-to-r2 [dir]     # dir defaults to ./uploads

import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { HeadObjectCommand } from '@aws-sdk/client-s3';
import { createSqlTag } from 'slonik';
import { getPool } from './pool.js';
import { contentTypeFor, getR2, putObject } from '../services/storageService.js';

const sql = createSqlTag({});
const LOCAL_PREFIX = '/uploads/';

async function sizeInBucket(key: string): Promise<number | null> {
  const { client, bucket } = getR2();
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return head.ContentLength ?? null;
  } catch (err) {
    if ((err as { name?: string }).name === 'NotFound') return null;
    throw err;
  }
}

async function main() {
  const dir = resolve(process.argv[2] ?? 'uploads');
  const { publicUrl } = getR2();
  const pool = await getPool();

  const urls = await pool.anyFirst(sql.unsafe`
    SELECT url FROM product_images WHERE url LIKE ${LOCAL_PREFIX + '%'}
    UNION SELECT image_url FROM categories WHERE image_url LIKE ${LOCAL_PREFIX + '%'}
    UNION SELECT hero_image_url FROM home_settings WHERE hero_image_url LIKE ${LOCAL_PREFIX + '%'}
  `);
  const referenced = new Set((urls as string[]).map((u) => u.slice(LOCAL_PREFIX.length)));

  const files = (await readdir(dir, { withFileTypes: true })).filter((f) => f.isFile()).map((f) => f.name);
  const missing = [...referenced].filter((f) => !files.includes(f));
  if (missing.length) {
    throw new Error(`${missing.length} file(s) referenced in the DB are not in ${dir}: ${missing.join(', ')}`);
  }

  let uploaded = 0;
  let skipped = 0;
  for (const name of files) {
    const body = await readFile(join(dir, name));
    if ((await sizeInBucket(name)) === body.length) {
      skipped++;
      continue;
    }
    await putObject(name, body, contentTypeFor(name));
    uploaded++;
  }
  console.log(`R2: ${uploaded} uploaded, ${skipped} already there (${files.length} files in ${dir}).`);

  const counts = await pool.transaction(async (tx) => {
    const swap = (col: string) =>
      sql.unsafe`${publicUrl + '/'} || substr(${sql.identifier([col])}, ${LOCAL_PREFIX.length + 1})`;
    const images = await tx.query(sql.unsafe`
      UPDATE product_images SET url = ${swap('url')} WHERE url LIKE ${LOCAL_PREFIX + '%'}`);
    const categories = await tx.query(sql.unsafe`
      UPDATE categories SET image_url = ${swap('image_url')} WHERE image_url LIKE ${LOCAL_PREFIX + '%'}`);
    const home = await tx.query(sql.unsafe`
      UPDATE home_settings SET hero_image_url = ${swap('hero_image_url')} WHERE hero_image_url LIKE ${LOCAL_PREFIX + '%'}`);
    return { product_images: images.rowCount, categories: categories.rowCount, home_settings: home.rowCount };
  });
  console.log('DB rows rewritten:', counts);

  await pool.end();
}

main().catch((err) => {
  console.error('uploads-to-r2 failed:', err);
  process.exit(1);
});

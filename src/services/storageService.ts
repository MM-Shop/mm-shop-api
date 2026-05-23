import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

// Local-disk storage. Files saved under MM_UPLOAD_DIR (defaults to <cwd>/uploads)
// and served by Express at /uploads/*. On posix hosts, point MM_UPLOAD_DIR at a
// persistent volume (e.g. /var/lib/mm-shop/uploads) so files survive redeploys.
// The contract (saveBuffer / deleteByUrl) is intentionally narrow so swapping to
// R2/S3 later is a one-file change — same shape, different impl.

const UPLOADS_DIR = resolve(process.env.MM_UPLOAD_DIR ?? join(process.cwd(), 'uploads'));
const PUBLIC_PREFIX = '/uploads';

const EXT_BY_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
};

export const ALLOWED_MIME = Object.keys(EXT_BY_MIME);
export const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export function uploadsDirectory(): string {
  return UPLOADS_DIR;
}

async function ensureDir() {
  if (!existsSync(UPLOADS_DIR)) {
    await mkdir(UPLOADS_DIR, { recursive: true });
  }
}

export interface SavedFile {
  url: string; // public URL clients use to fetch the file
  filename: string; // disk filename (for delete)
}

export async function saveBuffer(buffer: Buffer, mime: string, originalName?: string): Promise<SavedFile> {
  await ensureDir();
  const ext = EXT_BY_MIME[mime] ?? extname(originalName ?? '') ?? '';
  const filename = `${randomUUID()}${ext}`;
  await writeFile(join(UPLOADS_DIR, filename), buffer);
  return { url: `${PUBLIC_PREFIX}/${filename}`, filename };
}

export async function deleteByUrl(url: string): Promise<void> {
  if (!url.startsWith(`${PUBLIC_PREFIX}/`)) return;
  const filename = url.slice(PUBLIC_PREFIX.length + 1);
  // Defensive: reject anything that escapes the directory.
  if (filename.includes('/') || filename.includes('..')) return;
  const path = join(UPLOADS_DIR, filename);
  if (existsSync(path)) await unlink(path);
}

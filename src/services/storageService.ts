import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { extname } from 'node:path';
import { randomUUID } from 'node:crypto';

// Cloudflare R2 storage (S3-compatible API). Objects are stored flat as
// `<uuid>.<ext>` in R2_BUCKET and served publicly from R2_PUBLIC_URL (the bucket's
// r2.dev URL or a custom domain). The DB stores the full public URL, which the
// frontends use as-is. The contract (saveBuffer / deleteByUrl) is intentionally
// narrow so the backing store stays a one-file change.

const EXT_BY_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
};

export const ALLOWED_MIME = Object.keys(EXT_BY_MIME);
export const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const CACHE_CONTROL = 'public, max-age=604800'; // 7 days

interface R2Config {
  client: S3Client;
  bucket: string;
  publicUrl: string; // no trailing slash
}

let config: R2Config | null = null;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} environment variable is required`);
  return value;
}

export function getR2(): R2Config {
  if (!config) {
    const accountId = requireEnv('R2_ACCOUNT_ID');
    config = {
      client: new S3Client({
        region: 'auto',
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId: requireEnv('R2_ACCESS_KEY_ID'),
          secretAccessKey: requireEnv('R2_SECRET_ACCESS_KEY'),
        },
      }),
      bucket: requireEnv('R2_BUCKET'),
      publicUrl: requireEnv('R2_PUBLIC_URL').replace(/\/+$/, ''),
    };
  }
  return config;
}

export function contentTypeFor(filename: string): string | undefined {
  const ext = extname(filename).toLowerCase();
  return Object.entries(EXT_BY_MIME).find(([, e]) => e === ext)?.[0];
}

export async function putObject(key: string, body: Buffer, contentType?: string): Promise<string> {
  const { client, bucket, publicUrl } = getR2();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: CACHE_CONTROL,
    }),
  );
  return `${publicUrl}/${key}`;
}

export interface SavedFile {
  url: string; // public URL clients use to fetch the file
  filename: string; // object key in the bucket
}

export async function saveBuffer(buffer: Buffer, mime: string, originalName?: string): Promise<SavedFile> {
  const ext = EXT_BY_MIME[mime] ?? extname(originalName ?? '');
  const filename = `${randomUUID()}${ext}`;
  const url = await putObject(filename, buffer, mime);
  return { url, filename };
}

export async function deleteByUrl(url: string): Promise<void> {
  const { client, bucket, publicUrl } = getR2();
  if (!url.startsWith(`${publicUrl}/`)) return;
  const key = url.slice(publicUrl.length + 1);
  // Defensive: only flat keys we created.
  if (!key || key.includes('/') || key.includes('..')) return;
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

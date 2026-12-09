# Deploying MM Shop

MM Shop is three repos in the `MM-Shop` GitHub org. Deploy each from `main`.

| Repo | What it is | Runs as |
|---|---|---|
| `mm-shop-api` | Backend API (this repo) | Node.js process, port `PORT` |
| `mm-shop-web` | Public shop website | Static files (`dist/`) |
| `mm-shop-back-office` | Admin panel | Static files (`dist/`) |

## Server needs

- Node.js 22.9 or newer (the start script uses `--env-file-if-exists`) and pnpm.
- No local PostgreSQL: the database is hosted on Neon (Postgres 18). The server only needs outbound access to it on port 5432.
- A reverse proxy with HTTPS (nginx or Caddy) and a process manager (systemd or pm2).
- No persistent disk: uploaded images are stored in a Cloudflare R2 bucket and served from its public URL.

Suggested domains: one each for the shop, the admin panel and the API (e.g. `shop.example.com`, `admin.example.com`, `api.example.com`).

## Backend (mm-shop-api)

### Environment

Set these in `.env` next to `package.json`, or in the process manager:

| Variable | Required | Value |
|---|---|---|
| `DATABASE_URL` | yes | The Neon connection string, pooled endpoint: `postgresql://<user>:<password>@<endpoint>-pooler.<region>.aws.neon.tech/neondb?sslmode=require&channel_binding=require`. Copy it from the Neon console (Connect → Connection pooling on). |
| `JWT_SECRET` | yes | A new long random string, e.g. `openssl rand -hex 32`. Never reuse a local one. |
| `PORT` | no | Defaults to `3000`. |
| `R2_ACCOUNT_ID` | yes | Cloudflare account ID. |
| `R2_ACCESS_KEY_ID` | yes | From an R2 API token with Object Read & Write on the bucket. |
| `R2_SECRET_ACCESS_KEY` | yes | From the same token. |
| `R2_BUCKET` | yes | Bucket name. |
| `R2_PUBLIC_URL` | yes | Public base URL of the bucket: its `r2.dev` URL or a custom domain, no trailing slash. New image URLs are built from it, so changing it later means rewriting stored URLs. |

### Build and run

```bash
pnpm install --frozen-lockfile
pnpm build      # compiles to dist/
pnpm migrate    # applies new migrations; safe to run on every deploy
pnpm start      # node dist/server.js
```

Never run `pnpm seed` in production. It adds demo data and an `admin` user with a known password.

### Routes

- `/api/*`: public catalog read by the shop.
- `/api/auth/login`: admin login.
- `/api/admin/*`: admin endpoints, need a JWT from login.

The proxy must allow request bodies of at least 50 MB on `/api/admin` (up to 10 images of 5 MB each per upload), e.g. `client_max_body_size 50m;` in nginx.

There is no health endpoint yet. Monitor `GET /api/contacts`, which returns 200 when the API and the database are up.

## Frontends (mm-shop-web, mm-shop-back-office)

Both are Vite + React apps built to static files.

```bash
pnpm install --frozen-lockfile
VITE_API_BASE_URL=https://api.example.com pnpm build   # outputs dist/
```

- `VITE_API_BASE_URL` is the API origin only, with no trailing slash and no `/api`. The apps add `/api/...` themselves. Image URLs from the API are absolute R2 URLs and are used as-is. It's read at build time, so rebuild after changing it.
- Serve `dist/` from any static host or nginx.
- Both apps use client-side routing: unknown paths must return `index.html` (nginx: `try_files $uri /index.html;`).

## First deploy

The data is already in place: the database is on Neon and the images are in the R2 bucket, with the database pointing at their R2 URLs. There is nothing to restore.

1. Set the variables in [Environment](#environment).
2. Run `pnpm migrate`. Every migration is already applied on Neon, so each one prints "already applied, skipping".
3. Start the API and check the shop and admin panel load products and images, and that uploading an image in the admin panel works.
4. Change both admin users' passwords. One of them may still have the seed default.

## Backups

- Database: Neon keeps a point-in-time restore history (how far back depends on the Neon plan). For an independent copy, take a daily `pg_dump -Fc` with `pg_dump` 18 or newer, against the direct endpoint (the connection string without `-pooler`).
- Images: live in R2, which keeps them durably. For an independent copy, sync the bucket elsewhere (e.g. `rclone sync`) on a schedule.

Restoring needs both, since the database points to objects in the bucket.

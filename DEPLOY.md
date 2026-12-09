# Deploying MM Shop

MM Shop is three repos in the `MM-Shop` GitHub org. Deploy each from `main`.

| Repo | What it is | Runs as |
|---|---|---|
| `mm-shop-api` | Backend API (this repo) | Node.js process, port `PORT` |
| `mm-shop-web` | Public shop website | Static files (`dist/`) |
| `mm-shop-back-office` | Admin panel | Static files (`dist/`) |

## Server needs

- Node.js 22.9 or newer (the start script uses `--env-file-if-exists`) and pnpm.
- PostgreSQL 18 or newer. The data backup is from Postgres 18 and won't restore into an older version.
- A reverse proxy with HTTPS (nginx or Caddy) and a process manager (systemd or pm2).
- A persistent folder for uploaded images, e.g. `/var/lib/mm-shop/uploads`.
- Disk: the app and data take well under 1 GB. Only the uploads folder grows over time.

Suggested domains: one each for the shop, the admin panel and the API (e.g. `shop.example.com`, `admin.example.com`, `api.example.com`).

## Backend (mm-shop-api)

### Environment

Set these in `.env` next to `package.json`, or in the process manager:

| Variable | Required | Value |
|---|---|---|
| `DATABASE_URL` | yes | `postgresql://<user>:<password>@<host>:5432/<db>` |
| `JWT_SECRET` | yes | A new long random string, e.g. `openssl rand -hex 32`. Never reuse a local one. |
| `PORT` | no | Defaults to `3000`. |
| `MM_UPLOAD_DIR` | yes in prod | Absolute path of the persistent uploads folder. Defaults to `./uploads`, which is lost on redeploy. |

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
- `/uploads/*`: uploaded images, served from `MM_UPLOAD_DIR`.

The proxy must allow request bodies of at least 50 MB on `/api/admin` (up to 10 images of 5 MB each per upload), e.g. `client_max_body_size 50m;` in nginx.

There is no health endpoint yet. Monitor `GET /api/contacts`, which returns 200 when the API and the database are up.

## Frontends (mm-shop-web, mm-shop-back-office)

Both are Vite + React apps built to static files.

```bash
pnpm install --frozen-lockfile
VITE_API_BASE_URL=https://api.example.com pnpm build   # outputs dist/
```

- `VITE_API_BASE_URL` is the API origin only, with no trailing slash and no `/api`. The apps add `/api/...` and `/uploads/...` themselves. It's read at build time, so rebuild after changing it.
- Serve `dist/` from any static host or nginx.
- Both apps use client-side routing: unknown paths must return `index.html` (nginx: `try_files $uri /index.html;`).

## First deploy: moving the existing data

The current data (products, images, admin users) lives in two files handed over separately, not in git:

- `mm-shop.dump`: the database, `pg_dump` custom format from Postgres 18.
- `uploads.zip`: the image files the database points to.

The dump contains admin password hashes. Share both files privately and delete shared copies after the restore.

1. Create an empty database and user, and set `DATABASE_URL`. The database uses the `pgcrypto` extension, so the server needs Postgres's standard extensions installed (they are on most installs and managed hosts), and the restoring user must be allowed to create extensions in that database (e.g. the database owner).
2. Restore the database:
   ```bash
   pg_restore --no-owner --no-privileges -d "$DATABASE_URL" mm-shop.dump
   ```
3. Unzip the images into `MM_UPLOAD_DIR`:
   ```bash
   unzip uploads.zip -d /tmp/mm-uploads
   cp /tmp/mm-uploads/uploads/* "$MM_UPLOAD_DIR"/
   ```
   The database stores image paths as `/uploads/<file>`, so no database changes are needed.
4. Run `pnpm migrate`. Every migration is already in the backup, so each one prints "already applied, skipping".
5. Start the API and check the shop and admin panel load products and images.
6. Change both admin users' passwords. One of them may still have the seed default.

## Backups

- Database: a daily `pg_dump -Fc` of the production database.
- Images: a daily copy of `MM_UPLOAD_DIR`.

Restoring needs both, since the database points to files in the uploads folder.

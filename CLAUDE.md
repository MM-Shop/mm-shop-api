# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Stack

Express 5 (ESM) + TypeScript, Slonik with PostgreSQL, Zod, JWT (jsonwebtoken), bcryptjs, Multer. Package manager: pnpm. Dev runs via `tsx`, build is plain `tsc`.

## Commands

```bash
pnpm dev       # tsx watch src/server.ts (auto-loads .env)
pnpm build     # tsc → dist/
pnpm start     # node dist/server.js (loads .env if present)
pnpm migrate   # runs src/db/migrate.ts against DATABASE_URL
pnpm seed      # runs src/db/seed.ts
pnpm uploads-to-r2 [dir]  # one-off: copy local upload files to R2 and rewrite /uploads/ URLs in the DB
```

There is no test runner, linter, or formatter configured.

## Environment

`.env` is required. Variables: `DATABASE_URL` (Postgres connection string), `JWT_SECRET` (no default — server won't sign tokens without it), `PORT` (defaults to 3000), and the five `R2_*` variables for image storage (see File uploads).

## Architecture

### Request flow
`src/server.ts` is a thin listener; everything is wired in `src/app.ts`. Three route groups are mounted:

- `/api` → `listingRoutes` — public read-only endpoints for the storefront (flattened payload shapes)
- `/api/auth` → `authRoutes` — `POST /login` only
- `/api/admin` → `adminRoutes` — `router.use(requireAdmin)` applied at the router level, so every admin handler runs behind JWT auth

Each route handler is `validate(zodSchema)` middleware → service call → JSON response. Services never touch `req`/`res`; they take already-validated input and return plain objects. Routes never touch the DB directly.

### Data layer (Slonik)
`src/db/pool.ts` exports `getPool()` — a lazy singleton initialized from `DATABASE_URL` on first call. Queries use `sql.type(schema)` so Zod validates both query placeholders and result rows at runtime. Slonik-specific errors bubble to the global error handler, which maps them: `NotFoundError` → 404, `UniqueIntegrityConstraintViolationError` → 409 (with constraint name), `ForeignKeyIntegrityConstraintViolationError` → 400.

### Migrations
`src/db/migrate.ts` reads numbered `.sql` files from `src/db/migrations/` in alphabetical order, tracks applied ones in a `schema_migrations` table, and wraps each in a transaction. Idempotent — already-applied migrations are skipped. When adding a migration, follow the existing naming (`NNN-name.sql`).

### Auth
`POST /api/auth/login` → `adminUserService.verifyCredentials` checks `is_active=true` and `bcrypt.compare` against `password_hash` → signs JWT with `{sub, role: 'admin', username}` and 8h expiry. `middleware/auth.ts` `requireAdmin` reads the `Bearer` token, verifies, asserts `role === 'admin'`, and attaches `AdminPayload` to `req.admin`. Tokens that are missing, invalid, expired, or wrong role all throw 401.

### Validation
Schemas live in `src/schemas/`. Convention: one file per domain, exporting both DB row schemas (e.g. `adminUserRowSchema`) and request-body schemas (e.g. `loginBodySchema`). The `validate(schema)` middleware (`src/middleware/validation.ts`) `safeParse`s `req.body` and responds 400 with formatted Zod issues on failure. Type inference (`z.infer<...>`) is used throughout to keep service signatures aligned with schemas.

### File uploads
`src/middleware/upload.ts` configures Multer with memory storage, 5 MB / 10 file limit, and a whitelist of `image/png|jpeg|webp`. `src/services/storageService.ts` is the abstraction, backed by Cloudflare R2 through the S3 SDK (`@aws-sdk/client-s3`), configured by `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` and `R2_PUBLIC_URL`. `saveBuffer()` puts a UUID-named object (`<uuid>.<ext>`, flat keys, 7-day `Cache-Control`) and returns `{url: '<R2_PUBLIC_URL>/<uuid>.<ext>', filename}`; the DB stores that full URL and the frontends use absolute URLs as-is. `deleteByUrl()` only deletes URLs under `R2_PUBLIC_URL` with a flat key. The API does not serve files itself. The storage interface is intentionally swappable: to change providers, replace `storageService` only.

### Domain model
Categories → ProductGroups (the "product" container) → Products (variants of a group) → criteria values + product images. Admin endpoints return rich nested trees; listing endpoints return flattened shapes optimized for the storefront. Two separate sets of schemas reflect this split.

### Naming convention
DB columns are `snake_case`, request bodies and TypeScript types are `camelCase`. Services map between the two (e.g. `displayName` ↔ `display_name`). When writing a new service, follow the existing pattern — don't leak snake_case past the service boundary.

### Errors
`src/middleware/errorHandler.ts` is the final middleware. Throw `{statusCode, message, details?}` shapes (`AppError`) from services or middleware; the handler picks `statusCode` (defaults to 500) and logs 500s to console. Multer's own errors (oversize, wrong MIME) are caught in `app.ts` before the global handler and converted to 400 JSON.

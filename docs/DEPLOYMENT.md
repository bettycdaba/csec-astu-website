# Deployment Guide (Neon, Render, Cloudflare Pages)

This guide covers deploying the Phase 2 stack with **environment variable names only**. Never paste or commit secret values.

---

## Why `SameSite=Lax` matters on `pages.dev` and `onrender.com`

Our session cookie is intentionally set with **`HttpOnly; Secure; SameSite=Lax`** (NFR-014):

- `pages.dev` and `onrender.com` are on the Public Suffix List, so `https://your-site.pages.dev` and `https://your-api.onrender.com` are treated by browsers as **different sites (cross-site)**.
- A `SameSite=Lax` cookie **will not be sent** on cross-site `fetch()` requests from `pages.dev` to `onrender.com`, so sign-in will appear to succeed and then `/auth/me` will immediately return `401`.
- We **keep `SameSite=Lax`** (rather than weakening to `SameSite=None`) to preserve strong browser-level CSRF protection alongside our `Origin` check and `X-CSRF-Token` header.

### Supported ways to make cookies same-site

| Option | Setup | When to use |
|---|---|---|
| **Option A — Custom domains (recommended)** | Frontend on `https://csec-astu.org`, API on `https://api.csec-astu.org` | Both share the registrable domain `csec-astu.org`, so `SameSite=Lax` cookies work natively (SRS D-03 / Section 4.4). Use this for launch and production. |
| **Option B — Same-origin proxy on `pages.dev`** | Keep `VITE_API_BASE_URL` empty so the browser calls `https://your-site.pages.dev/api/v1/*`, and add a Cloudflare Pages Function (`functions/api/v1/[[path]].ts`) that forwards `/api/v1/*` requests to your Render API URL (preserving `Cookie`, `Set-Cookie`, `Origin`, and `X-CSRF-Token`). | Use this **only if** the custom domain (`csec-astu.org`) is not ready before deployment on `pages.dev` / `onrender.com`. Because the browser only talks to `your-site.pages.dev`, cookies are same-origin and `SameSite=Lax` works without weakening security. |

> **Recommendation:** Use **Option A** once DNS for `csec-astu.org` is available (OQ-11). While testing on `pages.dev` before DNS is ready, use **Option B** instead of changing cookie flags to `SameSite=None`. Note that if using Option B, set `CORS_ALLOWED_ORIGINS` on Render to `https://your-site.pages.dev` (and your custom domain once added) and ensure the proxy forwards `Origin` and `Set-Cookie` headers unaltered.

---

## 1. Database — Neon PostgreSQL (Free)

1. Create a Neon project (recommended region: Europe / Frankfurt, matching Render EU).
2. From **Connect**, copy:
   - Pooled connection string → `DATABASE_URL`
   - Direct (non-pooled) connection string → `DIRECT_URL`
3. Apply the schema migration from `backend/` using your local `backend/.env`:
   ```powershell
   node node_modules\prisma\build\index.js migrate deploy --schema prisma/schema.prisma
   node node_modules\prisma\build\index.js migrate status --schema prisma/schema.prisma
   ```
4. Create the first Super Administrator (and approved MVP accounts) locally with hidden password entry:
   ```powershell
   node --env-file=.env node_modules\tsx\dist\cli.mjs scripts\account-setup\create-admin.ts --name "Full Name" --email "admin@csec-astu.org" --role super_admin
   ```
   *(If locked out later, run `scripts/recovery/reset-password.ts --email "admin@csec-astu.org"`.)*
5. Back up the database with `pg_dump` before future schema migrations and weekly (NFR-009).

## 2. Image storage — Cloudinary

1. Create a Cloudinary account and retrieve its cloud name, API key, and API secret.
2. Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in Render's environment settings only.
3. Keep all three values empty in local environments until a Cloudinary account is approved and configured. The API rejects partial configuration and reports uploads as unavailable when no Cloudinary credentials are set.
4. The API accepts JPEG, PNG, and WebP uploads up to 5 MB. It stores images in Cloudinary, requests 640 px and 1280 px responsive derivatives, and strips metadata from public delivery versions.

---

## 3. Backend API — Render (Free Web Service)

1. Create a **New → Web Service** connected to your GitHub repository.
2. Settings:
   - **Root Directory:** `backend`
   - **Runtime:** Node (24.x — matches `.nvmrc` and `engines`)
   - **Build Command:** `npm ci && npm run prisma:generate && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/v1/health`
   - **Region:** Frankfurt (EU Central) — close to Neon EU and Ethiopia
3. Environment variable **names** to set in Render (set values privately in the Render dashboard):
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
   - `PORT` *(Render sets this automatically; optional to override)*
   - `NODE_ENV` *(set to `production`)*
   - `CORS_ALLOWED_ORIGINS` *(exact frontend origin(s), comma-separated, no trailing slash — e.g. `https://csec-astu.org`)*
   - `SESSION_COOKIE_NAME` *(optional; defaults to `csec_session`)*
   - `SESSION_COOKIE_SECURE` *(set to `true`)*
   - `SESSION_IDLE_MINUTES` *(optional; defaults to `30`)*
   - `SESSION_ABSOLUTE_HOURS` *(optional; defaults to `8`)*
   - `TRUST_PROXY` *(set to `1` on Render so client IP rate limiting uses the real caller IP)*
   - `LOGIN_MAX_ATTEMPTS` *(optional; defaults to `5`)*
   - `LOGIN_WINDOW_MINUTES` *(optional; defaults to `15`)*
   - `LOGIN_LOCK_MINUTES` *(optional; defaults to `15`)*
4. After deploy, attach the custom domain `api.csec-astu.org` (Option A) and wait for HTTPS certificate activation.
5. Note on free-plan behavior: Render sleeps after 15 minutes idle and may take ~1 minute to wake. The admin UI shows a wake-up notice after 4 seconds.

---

## 4. Frontend — Cloudflare Pages (Free)

1. Create a **Pages** project connected to your GitHub repository.
2. Build settings:
   - **Root directory:** `frontend`
   - **Build command:** `npm ci && npm run build`
   - **Build output directory:** `dist`
   - **Node version:** `24.13.0` (matches `.nvmrc`; set `NODE_VERSION` env var if needed)
3. Environment variable **names** to set in Cloudflare Pages:
   - `VITE_API_BASE_URL` *(Option A: `https://api.csec-astu.org`; Option B same-origin proxy: leave empty)*
   - `NODE_VERSION` *(optional; `24.13.0`)*
4. **Never** put any database URL, API secret, or password in `VITE_*` variables — frontend env vars are public in the browser bundle.
5. Attach custom domain `csec-astu.org` (Option A).
6. Cloudflare Pages serves `index.html` automatically for SPA routes such as `/admin`, `/admin/login`, and `/admin/accounts` when no `404.html` is present.

---

## 5. Post-deploy verification checklist (sign-in & cookies)

Run these checks on the deployed site (using browser DevTools → **Network** and **Application → Cookies**):

1. Open `/api/v1/health` → HTTP `200`, `{"status":"ok"}`.
2. Verify response headers on `/api/v1/health` include `Content-Security-Policy` and no `X-Powered-By`.
3. Open public homepage (`/`) and confirm all Phase 1 public pages load and navigate normally at **360 px**, **768 px**, and **1280 px**.
4. Open `/admin` while signed out → renders the Sign-in screen (no flash of protected data); Network shows `GET /api/v1/auth/me` returned `401`.
5. Sign in with your Super Admin account:
   - `POST /api/v1/auth/login` returns `200` with `{ user, csrfToken }` in JSON (no `passwordHash`).
   - Browser stores session cookie with **`HttpOnly`**, **`Secure`**, and **`SameSite=Lax`** checked.
   - No CSRF cookie is set.
6. Refresh `/admin` → stays signed in (`GET /api/v1/auth/me` returns `200` with `{ user, csrfToken }`).
7. Open `/admin/accounts` as Super Admin → lists accounts safely; verify Content Admin receives `403` when calling `GET /api/v1/admin/users`.
8. Click **Sign out** → `POST /api/v1/auth/logout` sends `X-CSRF-Token` and returns `200`; refreshing `/admin` shows the Sign-in screen again.
9. Test 5 wrong passwords in a row → 6th attempt returns `429` with `Retry-After` and shows the delay message.

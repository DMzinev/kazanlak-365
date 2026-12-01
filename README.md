# Казанлък 365 (Kazanlak 365)

Regional tourism web application for **Kazanlak Municipality** featuring:
- **Interactive Bounded Map** (Leaflet + OpenStreetMap locked to the Kazanlak region)
- **10 Starter Landmarks, 3 Signature Events & 3 Editable Local Producers** with **Best Time to Visit** guidance
- **Curated Tourist Routes** with stop-by-stop navigation and map overlays
- **Digital Passport ("Мини колекция")** with QR stamp collection and an in-browser camera QR scanner
- **Bilingual UI (`BG` / `EN`)**
- **Admin Portal (`/admin`)** with CRUD management and **QR Code Studio** (PNG/SVG export + Demo Scan)

---

## 1. Local Quickstart

```bash
npm install
npm run db:setup
npm run dev
```

Open `http://localhost:3000`.

### Default Admin Credentials
- **URL:** `http://localhost:3000/admin/login`
- **Email:** `admin@kazanlak365.bg`
- **Password:** `Kazanlak365!`

*(Change `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` or Render Environment Variables before public launch.)*

---

## 2. How QR Codes Work

Every QR code generated in `/admin/qr` encodes a signed URL to that place's info page:
```
https://<your-domain>/places/<slug>?stamp=<hmac-token>
```
- Scanning with a regular smartphone camera opens the landmark/event information page directly and **automatically unlocks its stamp** in the visitor's Digital Passport (`localStorage`).
- You can also open `/passport` and click **Scan QR Stamp** to use the built-in camera scanner or paste a demo link.

---

## 3. Customizing Later (Logo, Photos, Content)

### Adding a Logo
1. Save your logo file at `public/brand/logo.svg` (or `.png`).
2. Open `src/config/brand.ts` and set:
   ```ts
   logoUrl: "/brand/logo.svg",
   ```

### Swapping Photos & Adding Landmarks / Producers
- Placeholder illustrations live in `public/images/`. You can replace them or paste any image URL directly in the **Admin Portal** (`/admin/places`).
- All coordinates added via `/admin/places` are validated to stay inside **Kazanlak Municipality** (`42.50°N–42.82°N`, `25.12°E–25.62°E`).

---

## 4. Deploying on Render (Free Tier + Persistent Database)

Render's free web service filesystem resets on redeploy (so SQLite files do not persist), and Render's free PostgreSQL expires after 30 days. For permanent free hosting:

1. Create a free PostgreSQL database on **Neon** (`neon.tech`) or **Supabase** (`supabase.com`) and copy the `DATABASE_URL` (`postgresql://...`).
2. Push this repository to GitHub.
3. On **Render**, click **New + -> Web Service** (or **Blueprint** using `render.yaml`):
   - **Build Command:** `npm install && npm run render:build`
   - **Start Command:** `npm run start`
   - **Health Check Path:** `/api/health`
4. Add Environment Variables:
   - `DATABASE_URL` = your Neon/Supabase PostgreSQL connection string
   - `ADMIN_SESSION_SECRET` = any long random string
   - `STAMP_HMAC_SECRET` = any long random string
   - `ADMIN_EMAIL` = your admin email
   - `ADMIN_PASSWORD` = your admin password
   - `NEXT_PUBLIC_APP_URL` = `https://your-service.onrender.com`

`scripts/prepare-db.mjs` automatically switches Prisma from `sqlite` (local) to `postgresql` (Render) whenever `DATABASE_URL` starts with `postgres://` or `postgresql://`.

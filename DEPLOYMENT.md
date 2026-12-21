# Deploying Orynza — Luxury Jewellery Multi-Vendor Marketplace

Orynza runs a **Next.js 15 App Router (TypeScript + Tailwind CSS)** frontend (`web/`) paired with an **Express + MongoDB Atlas** REST API (`server/`).

## 1. Local Development

```bash
npm run install-all
npm run dev
```

- **Next.js Storefront & Portals**: `http://localhost:3000`
- **Express REST API**: `http://localhost:4000` (proxied automatically via Next.js `/api/*` and `/uploads/*` rewrites)

### Seeded Default Accounts (One-Time Auto-Seed on First MongoDB Connect)
- **Super Admin**: `admin@nexushub.com` / `123456789` (created once if missing)
- **Sample Verified Jewellery Houses** (seeded only when zero sellers exist):
  - `atelier@orynza.com` / `Seller@123` (*Aurelia Atelier Jaipur*)
  - `zaveri@orynza.com` / `Seller@123` (*Maison Zaveri Fine Diamonds*)

## 2. Docker Compose Deployment

```bash
cp server/.env.example server/.env
# Fill MONGO_URI, SESSION_SECRET, ENCRYPTION_KEY, GROQ_API_KEY, etc.
docker compose up --build -d
```

- Web App: `http://localhost:3000`
- Backend API: `http://localhost:4000/api/health`

## 3. Cloud Production Deployment (Vercel + Render / Railway)

### Backend (`server/` on Render or Railway)
- **Root Directory**: `server`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Health Check**: `/api/health`
- **Required Env Vars**: `PORT=4000`, `NODE_ENV=production`, `MONGO_URI`, `SESSION_SECRET`, `ENCRYPTION_KEY`, `CLIENT_URL=https://your-orynza-domain.vercel.app`, `EMAIL_USER`, `EMAIL_PASS`, `GROQ_API_KEY`, `SECURE_COOKIE=true`, `CROSS_SITE_COOKIES=true`.
- **Optional Razorpay**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`.

### Frontend (`web/` on Vercel or Render)
- **Root Directory**: `web`
- **Build Command**: `npm run build`
- **Start Command**: `npm start`
- **Required Env Vars**: `BACKEND_URL=https://your-backend.onrender.com`, `NEXT_PUBLIC_SITE_URL=https://your-orynza-domain.vercel.app`.

## 4. Quality Assurance Commands

```bash
npm test            # Runs backend RBAC, security & workflow test suite (13 tests)
npm run typecheck   # Runs strict TypeScript checking across web/
npm run build       # Builds production Next.js App Router bundle
```

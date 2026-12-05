# Tawsill

Order confirmation and delivery tracking for Algerian COD merchants (multi-merchant SaaS).
Arabic (RTL, default), French and English. See [ROADMAP.md](ROADMAP.md).

**Stack:** Vite + React 19 + TypeScript (strict), Tailwind v4, Convex (database, backend, auth, crons), Zod, Vitest.

## Setup

```bash
npm install
npx convex dev          # first run: log in, create a dev deployment (writes .env.local); keep it running
```

In a second terminal, set the backend environment (once per deployment) and seed the wilayas:

```bash
npx convex env set SITE_URL http://localhost:5173
npx convex env set ENCRYPTION_KEY "$(node -e "console.log(require('crypto').randomBytes(32).toString('base64'))")"
npx convex env set SHOPIFY_API_KEY <from your Shopify app>
npx convex env set SHOPIFY_API_SECRET <from your Shopify app>
npx convex run wilayas:seed
npm run dev             # http://localhost:5173
```

Communes are not seeded: import them with the internal function `wilayas:importCommunes`.

## Shopify app

In the Shopify Partner dashboard, create an app and set:

- **App URL:** your site URL
- **Allowed redirection URL:** `https://<deployment>.convex.site/shopify/callback`

Webhooks (`orders/create`, `orders/updated`, `fulfillments/create`, `app/uninstalled`) are registered automatically when a merchant connects, and point to `https://<deployment>.convex.site/shopify/webhooks`. The three GDPR webhooks must be set to that same URL in the app's settings.

## Deploy (Vercel)

1. Import the GitHub repo in Vercel. The build command is already set in `vercel.json` (`npx convex deploy --cmd 'npm run build'`).
2. In Vercel, add `CONVEX_DEPLOY_KEY` (Convex dashboard → production deployment → Settings → Deploy key).
3. On the **production** Convex deployment, set the same env vars as above (`npx convex env set --prod ...`, with `SITE_URL` = your domain), then run `npx convex run --prod wilayas:seed`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run dev:convex` | Convex dev deployment, watches `convex/` |
| `npm run check` | lint + typecheck + tests + build (same as CI) |
| `node scripts/e2e-backend.mjs` | 31 end-to-end checks against the running dev deployment (needs `SHOPIFY_API_SECRET` set) |

## Structure

- `src/` React app: `features/*` (one folder per page), `components/`, `i18n/locales/` (ar, fr, en)
- `convex/` schema and backend: orders, Shopify OAuth + webhooks, tracking, team, stats, crons
- `shared/carriers/` delivery companies: `catalog.ts` lists ~97 Algerian companies, each on one of 6 API platforms (`platforms/`: Yalidine, EcoTrack, Procolis, NOEST, Maystro, ZR Express). A new company on a supported platform is one line in the catalog.
- `shared/` pure TypeScript used by both, with tests: phone, wilayas, statuses, scheduling, crypto, Shopify mapping, carriers
- `src/config/brand.ts` brand name, and `src/config/plans.ts` pricing: **edit these before launch**

## Security notes

- The merchant is always derived from the signed-in user; roles (owner > manager > agent) are checked in every Convex function.
- Shopify tokens and carrier credentials are encrypted with AES-256-GCM (`ENCRYPTION_KEY`, server env only).
- Shopify webhooks are verified with HMAC on the raw body and processed idempotently (webhook ID + order ID).

# Roadmap

Multi-merchant order-confirmation and delivery-tracking platform for Algerian COD merchants.
Stack: Vite + React + TypeScript, Convex, Convex Auth, Tailwind + shadcn/ui, Zod, Vitest, Vercel.

## M0 — Foundation
- [x] Vite + React + TypeScript (strict), Tailwind v4, shadcn/ui config
- [x] i18n: Arabic (RTL, default), French, English
- [x] Lint (oxlint), typecheck, Vitest, GitHub Actions CI
- [x] `.env.example`, Vercel SPA config
- [x] Convex schema (draft)
- [ ] Link Convex deployment (`npx convex dev`) and commit `convex/_generated`
- [ ] GitHub repo with protected `main`; Vercel Preview + Production

## M1 — Confirmation MVP
- [ ] Auth (Convex Auth), merchant onboarding, roles: owner / manager / agent
- [ ] Permission checks in every Convex function
- [ ] 58 wilayas + communes, phone normalization (+213) ✅ tests, home / stopdesk
- [ ] Shopify OAuth, HMAC-verified webhooks, idempotent `orders/create` & `orders/updated`
- [ ] Confirmation queue with filters (status, wilaya, agent), real-time
- [ ] Call screen: confirm / cancel / postpone / no answer / edit address & quantity
- [ ] Call attempt log, max attempts, full edit audit log
- [ ] Tracking: Yalidine adapter, tracking ID manual or from Shopify fulfillments
- [ ] Polling with backoff, normalized shipping statuses

## M2 — Team & call center
- [ ] Order distribution (manual + round-robin), product assignment per agent
- [ ] Agent performance, abandoned checkouts follow-up
- [ ] Duplicate order detection, fraud detection (return rate per customer, block list)
- [ ] Customer profiles and tags

## M3 — Products, stock & profit
- [ ] Products, categories, stock movements, low-stock alerts
- [ ] Delivery pricing per carrier / wilaya / commune / delivery type / product
- [ ] Profit calculation, daily profit & delivery report, statistics dashboard
- [ ] Meta Conversions API: report confirmed & delivered orders; UTM / campaign stats

## M4 — Shipping automation
- [ ] Auto-upload to carriers (Yalidine, ZR Express, Maystro, NOEST)
- [ ] Bulk label printing, lost-order alerts, customer status notifications (SMS / WhatsApp)

## M5 — Own delivery fleet
- [ ] Couriers per wilaya, productivity, payouts & accounting

## M6 — More order sources
- [ ] Google Sheets, Facebook Lead Ads, other store platforms

## M7 — Public site, billing & pilot
- [ ] Landing, features, pricing, privacy pages (AR / FR / EN)
- [ ] Subscription plans (order quotas), free trial
- [ ] Pilot with 2–3 merchants, Sentry error tracking

## Later
- [ ] COD reconciliation against carrier payouts
- [ ] Store builder (themes, catalog, checkout)

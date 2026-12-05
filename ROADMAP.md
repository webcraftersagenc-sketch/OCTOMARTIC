# Roadmap

Multi-merchant order-confirmation and delivery-tracking platform for Algerian COD merchants.
Stack: Vite + React + TypeScript, Convex, Convex Auth, Tailwind + shadcn/ui, Zod, Vitest, Vercel.

## M0 — Foundation
- [x] Vite + React + TypeScript (strict), Tailwind v4, shadcn/ui config
- [x] i18n: Arabic (RTL, default), French, English
- [x] Lint (oxlint), typecheck, Vitest, GitHub Actions CI
- [x] `.env.example`, Vercel SPA config
- [x] Convex schema (draft)
- [x] Link Convex deployment (`npx convex dev`) and commit `convex/_generated`
- [ ] GitHub repo with protected `main`; Vercel Preview + Production

## M1 — Confirmation MVP
- [x] Auth (Convex Auth), merchant onboarding, roles: owner / manager / agent
- [x] Permission checks in every Convex function
- [x] 58 wilayas (communes: import with `wilayas:importCommunes`), phone normalization (+213) ✅ tests, home / stopdesk
- [x] Shopify OAuth, HMAC-verified webhooks, idempotent `orders/create` & `orders/updated`
- [x] Confirmation queue with filters (status, wilaya, agent), real-time
- [x] Call screen: confirm / cancel / postpone / no answer / edit address & quantity
- [x] Call attempt log, max attempts, full edit audit log
- [x] Tracking: ~97 carriers on 6 platforms (Yalidine, EcoTrack, Procolis, NOEST, Maystro, ZR); tracking ID manual or from Shopify fulfillments
- [x] Polling with backoff, normalized shipping statuses

## M2 — Team & call center
- [x] Order distribution (manual + round-robin)
- [ ] Product assignment per agent
- [ ] Agent performance, abandoned checkouts follow-up
- [ ] Duplicate order detection, fraud detection (return rate per customer, block list)
- [ ] Customer profiles and tags

## M3 — Products, stock & profit
- [ ] Products, categories, stock movements, low-stock alerts
- [ ] Delivery pricing per carrier / wilaya / commune / delivery type / product
- [x] Statistics dashboard, profit calculator
- [ ] Daily profit & delivery report
- [ ] Meta Conversions API: report confirmed & delivered orders; UTM / campaign stats

## M4 — Shipping automation
- [ ] Auto-upload to carriers (Yalidine, ZR Express, Maystro, NOEST)
- [ ] Bulk label printing, lost-order alerts, customer status notifications (SMS / WhatsApp)

## M5 — Own delivery fleet
- [ ] Couriers per wilaya, productivity, payouts & accounting

## M6 — More order sources
- [ ] Google Sheets, Facebook Lead Ads, other store platforms

## M7 — Public site, billing & pilot
- [x] Landing, features, pricing, privacy pages (AR / FR / EN)
- [ ] Subscription plans (order quotas), free trial
- [ ] Pilot with 2–3 merchants, Sentry error tracking

## Later
- [ ] COD reconciliation against carrier payouts
- [ ] Store builder (themes, catalog, checkout)

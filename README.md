# cod-platform

Order confirmation and delivery tracking for Algerian COD merchants. See [ROADMAP.md](ROADMAP.md).

## Setup

```bash
npm install
npx convex dev        # first run: log in and create a dev deployment (writes .env.local)
npm run dev           # in a second terminal
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run dev:convex` | Convex dev deployment, watches `convex/` |
| `npm run check` | lint + typecheck + tests + build (same as CI) |

## Structure

- `src/` React app (pages, features, i18n, UI)
- `convex/` Convex schema and backend functions
- `shared/` pure TypeScript used by both (phone, statuses, Zod schemas)

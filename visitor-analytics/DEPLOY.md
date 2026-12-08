# Deployment Guide — Host AI Visitor Analytics

This guide helps an AI agent (Cursor) set up and run the project from the
provided zip.

## 1. Prerequisites

- **Node.js 20+** and **Bun** (package manager + runtime)
  - Install Bun: `curl -fsSL https://bun.sh/install | bash`
- **Python 3** (only for the optional `rename-words.py` helper script)

Verify:
```bash
bun --version    # >= 1.1
node --version   # >= 20
```

## 2. Setup (run in project root)

```bash
# Install all dependencies (Next.js 16, Prisma, Plotly, Recharts, shadcn/ui…)
bun install

# Create the SQLite database + generate the Prisma client
bun run db:push

# Seed realistic demo data (3 venues, ~160 visitors, ~2000 visits,
# CV demographics, planted co-visit clusters for cohort analysis)
bun ./prisma/seed.ts

# Start the dev server
bun run dev
```

Open `http://localhost:3000` in a browser. You should see the workspace
with the Overview page, RU by default, venue "Кафе Огонёк" selected.

> **Note:** The SQLite database file (`db/custom.db`) is **not** in the
> zip. It's created by `db:push`. If you see "venues not found", run
> the seed script.

## 3. What's included in the zip

```
host-ai-visitor-analytics/
├── .env                        # DATABASE_URL
├── .gitignore
├── README.md                   # Overview
├── DEPLOY.md                   # This file
├── package.json                # All deps + scripts
├── bun.lock                    # Lockfile (use Bun)
├── next.config.ts
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.mjs
├── components.json             # shadcn/ui config
├── eslint.config.mjs
├── Caddyfile                   # Gateway config (sandbox only — ignore for local)
├── prisma/
│   ├── schema.prisma           # Venue, Guest (gender/ageRange), Visit
│   └── seed.ts                 # Demo data generator
├── public/
│   ├── guests/                # 8 CV-style portrait photos (p1–p8.png)
│   ├── logo.svg
│   └── robots.txt
├── scripts/
│   ├── gen-avatars.ts          # Regenerate portraits via z-ai-web-dev-sdk
│   └── rename-words.py         # Bulk RU→EN word replacement helper
└── src/                        # Full application source
    ├── app/                    # API routes + page + layout
    ├── components/             # UI components
    └── lib/                    # Analytics, API client, i18n, types
```

## 4. What's NOT included (regenerate these)

| Excluded | Why | How to regenerate |
|---|---|---|
| `node_modules/` | Too large, platform-specific | `bun install` |
| `.next/` | Build cache | Auto-created on `bun run dev` |
| `db/custom.db` | Binary database | `bun run db:push && bun ./prisma/seed.ts` |
| `dev.log` | Runtime log | Auto-created |
| `.git/` | Version history | `git init` if needed |

## 5. Key commands

```bash
bun run dev          # Dev server (port 3000, hot reload)
bun run lint         # ESLint check
bun run db:push      # Sync schema → DB (accepts data loss on schema change)
bun run db:generate  # Regenerate Prisma client after schema changes
bun ./prisma/seed.ts # Re-seed (clears all data first)
```

## 6. Architecture quick reference

- **Single route:** Only `/` exists. Page switching (Overview / Visitors /
  Social) is in-place via Zustand state — no Next.js routing.
- **i18n:** `src/lib/i18n/dictionary.ts` has all RU/EN strings. The
  `useT()` hook reads locale from Zustand. Switching language re-fetches
  all API data with localized backend strings (locale is in every query
  key + API call as `?lang=ru|en`).
- **Analytics:** `src/lib/analytics.ts` contains pure functions
  (`buildOverview`, `buildSocial`, `buildPairInsight`, `buildGuestProfile`)
  that are locale-aware — they produce localized insights, cohort labels,
  and caveats server-side.
- **Charts:** Recharts for compositional charts (donuts, bars, area
  trend). Plotly.js (dynamic import, no SSR) for the network graph and
  bubble map.
- **Trend granularity:** The Overview trend chart supports Hourly / Daily
  / Weekly / Auto granularity with a Brush for zoom in/out.

## 7. Common issues & fixes

### "Cannot find module '@prisma/client'"
The Prisma client wasn't generated. Run:
```bash
bun run db:generate
```

### "venues not found" or empty pages
The database isn't seeded. Run:
```bash
bun ./prisma/seed.ts
```

### Port 3000 already in use
Kill the process or change the port in `package.json`:
```json
"dev": "next dev -p 3001"
```

### Plotly charts don't render
Plotly is loaded client-side only (dynamic import). Make sure you're not
trying to render it during SSR. The `Plot` component in
`src/components/workspace/plot/` handles this.

### Gender/age demographics show 0
The `gender`/`ageRange` fields require the Prisma client to know about
them. If you changed the schema, run:
```bash
bun run db:push
bun ./prisma/seed.ts
```

### Language switch doesn't update data
The locale must be in the React Query key. Check `src/lib/api.ts` — every
`qk.*` function includes `locale` as a segment. API calls pass `lang` as
a query param.

## 8. Deploying to production

### Local / zip demo

```bash
bun run build       # Production build
bun run start       # Start production server (after build)
```

### Live owner analytics (hostai.kz/analytics)

```bash
bash scripts/deploy_admin.sh
```

That script: Cloud Build → image `gcr.io/hostai-505414/hostai-visitor-admin:<tag>` →
Cloud Run service `hostai-visitor-admin` (base path `/analytics`) →
**routes 100% traffic to the new revision**.

### Seeded demo (hostai.kz/demoanalytics)

```bash
bash scripts/deploy_demo.sh
```

Deploys Cloud Run `hostai-visitor-analytics` (europe-west1, base path
`/demoanalytics`, `DATA_MODE=demo`, SQLite seed in the image). The workspace
chrome matches `/analytics` (no marketing top nav); a small «Пример данных»
badge is the only demo cue. Always shift 100% traffic to the new revision.

#### Cloud Run revision ≠ git merge

- A **revision** is an immutable deploy snapshot (e.g. `…-00021-jan`).
- A successful build creates a **new** revision; it does not edit the old one.
- If traffic stays pinned on an old revision, owners still see the old UI even
  though the new image exists. That is **not** a missing git merge or data
  migrate — fix by shifting traffic (the deploy script does this).
- Confirm after deploy:

```bash
gcloud run services describe hostai-visitor-admin --region=asia-south1 \
  --format='yaml(status.traffic,status.latestReadyRevisionName)'
```

Metric definitions and the «Разовые / Повторные» rules: **`METRICS.md`**.  
LB paths: **`scripts/lb_route_admin.md`** (`/analytics` = owners; `/admin` = ops console).

## 9. For Cursor agents

When asked to modify this project:

1. **Read the architecture:** `README.md` (project structure) +
   `DEPLOY.md` (this file) + `METRICS.md` (KPI definitions).
2. **i18n:** All user-facing strings live in `src/lib/i18n/dictionary.ts`.
   Backend-generated strings (insights, caveats) are in
   `src/lib/analytics.ts` and use `getDict(locale)`.
3. **API contract:** `src/lib/types.ts` defines all response shapes.
   `src/lib/api.ts` has typed fetchers + query keys.
4. **Lint before committing:** `bun run lint` must pass.
5. **Test after changes:** `bun run dev` + open `http://localhost:3000`.
   Verify the three pages load, popups open, language switches.
6. **After live deploy:** verify traffic is on the latest revision (section 8);
   hard-refresh `https://www.hostai.kz/analytics`.

The codebase follows these conventions:
- `"use client"` for all interactive components
- shadcn/ui components in `src/components/ui/` (don't modify)
- Workspace components in `src/components/workspace/`
- Server-side analytics are pure functions (no Prisma imports)
- API routes are thin handlers that call analytics functions

# Host AI — Visitor Analytics Workspace

A production-ready Next.js 16 application for restaurant/venue visitor analytics.
Three connected views: **Overview**, **Visitors**, **Social connections** — with
CV-derived demographics, behavioral cohorts, bilingual UI (RU/EN), and
modern Plotly + Recharts visualizations.

> **For Cursor agents:** Read `DEPLOY.md` first — it contains the exact setup
> commands, architecture overview, and common pitfalls. For overview KPI /
> chart definitions and the «Разовые vs Повторные» rules, read `METRICS.md`
> and use skill **hostai-dashboard-metrics** on every related change.

## Tech stack

- **Framework:** Next.js 16 (App Router) + TypeScript 5
- **Styling:** Tailwind CSS 4 + shadcn/ui (New York)
- **Database:** Prisma ORM + SQLite
- **State:** Zustand (workspace + i18n), TanStack React Query (server data)
- **Charts:** Recharts (compositional) + Plotly.js (network graph, bubble map)
- **Icons:** Lucide React
- **i18n:** Custom Zustand store + bilingual dictionary (RU/EN)

## Quick start

```bash
# 1. Install dependencies
bun install

# 2. Push the database schema + generate the Prisma client
bun run db:push

# 3. Seed realistic demo data (3 venues, ~160 visitors, ~2000 visits,
#    demographics, planted co-visit cohorts)
bun ./prisma/seed.ts

# 4. (Optional) Regenerate the 8 visitor avatar portraits via the
#    image-generation skill (photos are already included in public/guests/)
bun ./scripts/gen-avatars.ts

# 5. Start the dev server
bun run dev
```

The app runs on `http://localhost:3000`.

## Scripts

| Command | Description |
|---|---|
| `bun run dev` | Start Next.js dev server (port 3000) |
| `bun run lint` | Run ESLint |
| `bun run db:push` | Push Prisma schema to SQLite + generate client |
| `bun run db:generate` | Regenerate Prisma client only |
| `bun ./prisma/seed.ts` | Seed demo data (clears existing data first) |
| `bun ./scripts/gen-avatars.ts` | Generate 8 CV-style portrait photos |

## Environment

`.env` contains a single variable:

```
DATABASE_URL=file:./db/custom.db
```

The SQLite database file is created automatically on `db:push`. It is
**not** shipped in the zip — seed it after setup.

## Project structure

```
src/
├── app/
│   ├── api/                    # API route handlers (locale-aware)
│   │   ├── workspace/          # Venues list
│   │   ├── overview/           # KPIs + demographics + trend
│   │   ├── guests/             # Guest list + profile + employee toggle
│   │   │   └── [id]/
│   │   │       └── employee/
│   │   └── social/             # Graph + matrix + pair insight
│   │       └── pair/
│   ├── layout.tsx              # Root layout (themes, query provider)
│   ├── page.tsx                # Single-route workspace shell
│   └── globals.css             # Tailwind + premium tokens
├── components/
│   ├── ui/                     # shadcn/ui primitives
│   ├── workspace/
│   │   ├── overview/           # KPI cards, charts (gender, age, frequency, trend)
│   │   ├── guests/             # List + bubble map
│   │   ├── social/              # Network graph (Plotly) + matrix + pairs list
│   │   ├── plot/                # Plotly wrapper (dynamic import, no SSR)
│   │   ├── shared.tsx           # KpiCard, ChartCard, StateView, DeltaBadge…
│   │   ├── context-bar.tsx     # Venue + date range selector
│   │   ├── sidebar.tsx          # Left nav
│   │   ├── language-switch.tsx  # RU/EN toggle
│   │   ├── guest-profile-sheet.tsx
│   │   └── pair-insight-sheet.tsx
│   └── providers/              # Theme + React Query providers
├── lib/
│   ├── i18n/
│   │   ├── dictionary.ts        # All RU/EN strings (~300 keys)
│   │   ├── store.ts             # Zustand locale store
│   │   ├── use-t.ts             # useT() hook
│   │   └── server.ts            # Server-side dictionary access
│   ├── analytics.ts             # Pure analytics functions (locale-aware)
│   ├── api.ts                   # Typed API client + query keys
│   ├── db.ts                    # Prisma client singleton
│   ├── date.ts                  # Locale-aware date helpers
│   ├── segments.ts              # Segment colors
│   └── types.ts                 # Shared TS interfaces
└── store/
    └── workspace.ts             # Zustand: venue, date, page, sheets
```

## Architecture notes

- **Single route:** Only `/` is user-facing. Page switching (Overview /
  Visitors / Social) is in-place via Zustand state — no client-side routing.
- **Bilingual everything:** Switching RU/EN updates the UI **and**
  re-fetches all API data with localized backend strings (insights,
  cohort labels, caveats, date formats). Locale is part of every React
  Query key.
- **CV-derived demographics:** Each visitor has `gender` and `ageRange`
  fields (simulating a computer-vision pipeline). The Overview shows
  gender + age-group distributions.
- **Behavioral cohorts:** The Social view classifies recurring pairs as
  *potential colleagues* (weekday lunch), *friends* (evening), or
  *family* (weekend daytime) — always with honest caveats that these
  are hypotheses, not confirmed relationships.
- **Honest data:** Arrival-time overlaps never claim to prove personal
  connections. Every cohort/pair insight includes a caveat.

See `DEPLOY.md` for the full deployment guide.

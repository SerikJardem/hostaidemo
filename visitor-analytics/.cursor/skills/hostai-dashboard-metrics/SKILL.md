---
name: hostai-dashboard-metrics
description: >-
  Reviews and guards HostAI owner analytics overview metrics (unique visitors,
  one-time vs repeat, frequency, demographics, Social method notes). Use when
  changing visitor-analytics overview/KPI/charts, METRICS.md, Social thresholds,
  or when the user asks why dashboard numbers look wrong, “too high”, or a
  deploy “didn’t change” the UI.
---

# HostAI dashboard metrics control

Marketing-facing analytics for venue owners at **`/analytics`** (not `/admin`,
not demoanalytics).

## Before any overview / KPI / Social copy change

1. Read `visitor-analytics/METRICS.md` (source of truth for definitions).
2. Trace the formula in `src/lib/analytics.ts` (`buildOverview`, `buildSocial`, `visitDayCounts`).
3. Check RU + EN strings in `src/lib/i18n/dictionary.ts` match the formula.
4. Run the **consistency check** below; fix or document before deploy.

## Canonical overview meanings

| Label | Formula |
|-------|---------|
| Разовые / One-time | visit-days in selected range **== 1** |
| Повторные / Repeat | visit-days in selected range **≥ 2** |
| Frequency 4+ | true regulars (“ядро”) |
| Visit-day | earliest arrival per guest per count day: 06:00–06:00 `Asia/Almaty`. An arrival before 06:00 belongs to the previous count day. |

**Forbidden:** calling one-timers «Постоянные» / “returning” based on `firstSeen` age (`isNewVisitor` / 7-day face age). Face age may appear only as a separately named KPI, never as the main loyalty donut.

**Word:** owner-facing Russian uses **посещение**, not **визит**. English and code keep “visit” / visit-day.

## Consistency check (required)

For the same venue + date range:

- One-time count ≈ frequency bucket **1**
- Repeat count ≈ frequency **2–3** + **4+**
- One-time + repeat = unique visitors (non-employees)
- If labels say “period behavior” but code uses `firstSeen` / `isNewVisitor`, **reject** the change

## Social (do not conflate with overview)

- Retail: ≤30 min, ≥3 shared count days, first visit of the count day, baseline on
- HoReCa: **&lt;1 min**, ≥2 shared count days, first visit of the count day, baseline off
- **Groups** (separate): companies of ≥3 whose first arrivals of one count day sit inside one minute. Portrait size = distinct people they arrive with. The largest face in a company is the connector. The graph draws each company as its own cluster: k nearest co-arrivals, the connector linked to several people, clusters kept apart. One night is enough. Do not treat this as the recurring-pair graph.

## Deploy / “no change after refresh”

A Cloud Run **revision** is an immutable deploy. New builds create new
revisions; traffic can stay on an old one. That is **not** a missing git
merge or data migrate. After `scripts/deploy_admin.sh`, confirm
`status.traffic` is 100% on `latestReadyRevisionName`. Owners use
`https://www.hostai.kz/analytics`.

## UI review checklist (Overview charts)

Run this whenever changing Overview chart UI or copy:

1. **No “computer vision” / CV marketing copy** in owner-facing RU/EN strings (subtitles, footers, tooltips). Internal code comments may still say CV.
2. **Legend / pills must not crop** counts or percentages — use `ChartLegendPill` (wrap + popover), never fixed-width chips that clip 4–5 digit numbers.
3. **Color roles** from `src/lib/overview-colors.ts`:
   - Loyalty / frequency: 1 → neutral gray, 2–3 → brand amber, 4+ → green (`--good`). Pair-graph rings use the same three colors. Avatar size grows with how many distinct people someone arrives with; the largest face in a company is the connector.
   - Gender uses a separate demographic palette (male/female/unknown) — do not reuse loyalty orange for “majority”
   - Age bars → info (single series)
4. **Agent**: `hostai-dashboard-metrics` owns definitions + this UI checklist; design polish still follows product designer direction.

## Performance (light Overview)

Overview = KPIs + small charts + **16 avatars**. See `PERFORMANCE.md`.

- Sign-in must not block on full Vision export (`loadLiveVenueMeta` + `warmLiveVenueExport`).
- Overview / Guests / Social share hour-bucketed ~180d export cache.
- Prefetch Guests + Social after Overview lands; do not make Overview wait on them.

## Every change — review output

When you touch overview/KPI/frequency/Social method notes, leave a short review:

```
Metrics review:
- Charts touched: …
- Definitions still match METRICS.md: yes/no
- Sibling consistency (donut ↔ frequency): yes/no
- Copy RU/EN updated: yes/no
- UI checklist (CV copy / crop / colors): yes/no/n/a
- Perf path (warm cache / light overview): yes/no/n/a
- Deploy needed: analytics Cloud Run / none
- Traffic on latest revision: yes/no/n/a
```

Update `METRICS.md` in the same change if any definition moved.

# Analytics load performance

Owner analytics at `/analytics` should show **Overview first**, then warm Guests / Social in the background.

## What Overview needs

Light payload only:

- KPI numbers (uniques, visits, one-time / repeat, deltas)
- Four small chart series (loyalty, frequency, gender, age)
- Top **16** visitor avatars (separate `/api/overview/top-visitors`)

No guest list pages, no Social graph, no full face gallery.

## Live data path (HostAI Core / Vision)

| Step | What happens |
|------|----------------|
| Sign-in → `GET /api/workspace` | Venue **meta only** (name, product line). Does **not** wait on visit export. |
| Warm (async) | Fire-and-forget Vision export for the shared window (~**180 days** = 90d lookback + previous equal window). |
| Overview / Guests / Social | `loadVenueData` uses the same hour-bucketed `since`, so requests share the in-process cache (TTL **5 min**). |
| Next visit / sign-in | Cache miss after TTL → re-fetch; otherwise incremental feel via warm + React Query `staleTime`. |

Constants live in `src/lib/vision.ts`: `ANALYTICS_LOOKBACK_DAYS`, `ANALYTICS_EXPORT_DAYS`, `analyticsExportSinceUnix()`.

## Frontend

- Overview + top-16 load in parallel (two queries).
- After Overview succeeds: prefetch top visitors (if not already), then idle-prefetch Guests page 1 + Social.
- Default React Query `staleTime` 30s; Overview / prefetched tabs use 60s.

## Future: Core-side 90d snapshot (not required for current ship)

Ideal HostAI Core addition (document only until built):

1. Nightly (or on ingest) materialize per-`venue_id` **90d analytics snapshot** (counts + top faces).
2. Dashboard `GET` overview from snapshot first (&lt;100ms), then refresh from live export.
3. Incremental: snapshot watermark + delta since last sync.

Until then, warm-on-login + shared export cache is the production path.

## Ops checklist when “slow” or “old numbers”

1. Confirm Cloud Run traffic is 100% on latest revision (`DEPLOY.md`).
2. Cold start: `min-instances` ≥ 1 on `hostai-visitor-admin`.
3. Vision `/v1/analytics/export` latency — that call dominates first paint after cache miss.

# HostAI analytics metric definitions

Owner dashboard: **`https://www.hostai.kz/analytics`** (login `/analytics/login`; legacy `/login` redirects there).  
**Not** `/admin` — that is the HostAI ops console (`sj-test-vision`).  
Code: `visitor-analytics` (`buildOverview`, guest tags, Social). Cloud Run service name (historical): `hostai-visitor-admin`.

## Insight unit

Owner-facing Russian says **посещение**, not **визит**. Internally a посещение is one **visit-day**: one credit per guest per **count day**. A count day opens at **06:00 Asia/Almaty** and closes at **06:00 the next morning**. The date is the morning it opened. An arrival at 05:59 still belongs to the previous count day. The credit is the earliest arrival inside that window. Raw camera detections are not stacked into KPIs.

## Overview charts

| Chart / KPI | Definition | Not this |
|-------------|------------|----------|
| **Unique visitors** | Distinct non-employee guests with ≥1 visit-day in the selected range. A HoReCa face is an employee only while the staff directory still lists them; once they are turned off or removed, the same face counts as a visitor again, including visit-days already stored. Retail has no staff directory. | Detections |
| **Total visits** | Sum of visit-days in the range | Unique people |
| **One-time (Разовые)** | Guests with **exactly 1** visit-day in the range | “Face older than 7 days” |
| **Repeat (Повторные)** | Guests with **≥2** visit-days in the range | Lifetime loyalty / known gallery |
| **Frequency 1 / 2–3 / 4+** | Same visit-day counts, finer buckets. **4+** = true regulars (“ядро”) | Face age |
| **Demographics** | Gender and age are **independent**. Gender donut = male / female / unknown gender. Age bars = visitors with a known age range, stacked male / female / unknown gender. Missing age → not in age bars (not a gray slice). Owner UI: no “computer vision” / CV wording. | |

### Why «Постоянные» was wrong

Previously the donut used `isNewVisitor(firstSeen, windowEnd)` (face age ≤7 days = «Новые», else «Постоянные»). That labeled ~70%+ as «Постоянные» while frequency showed ~90% with a single visit-day — same people, different meanings. **Labels must match period behavior**, not gallery age.

### Churn risk

A guest has a rhythm when they have at least 3 visit-days and at least 2 gaps. The rhythm is the median of the last ≤8 gaps. They are in the risk zone when the days since the last visit-day are more than 1.5× that rhythm, measured to the end of the selected window. The KPI is that share. The overview list is those same people, most overdue first. It does not use a different formula.

### Traffic context layers

The unique-visitor trend draws the current period only. Comparison with the previous equal window stays on the KPI cards. Weather (Open-Meteo, Almaty) and public holidays plus Almaty City Day are optional notes on that trend. Weather is one line at the top of the chart: a condition icon, then the temperature. An event day shows a count above the date; the names open on hover. They do not change any KPI. Hourly trend has no overlay.

Guest list filters/tags and the Sankey **segment** column use the same visit-day buckets:
**Разовые (1) · Повторные (2–3) · Частые (4+)**. Sankey **loyalty** is period continuity
(new in window / was in previous window / no prior-period visit) — not face age.

## Social graph

| Product line | Coincidence | Min shared days | Binding |
|--------------|-------------|-----------------|---------|
| **retail** | ≤30 minutes | ≥3 | First visit of the count day only; baseline filter |
| **horeca** | **&lt;1 minute** | ≥2 | First visit of the count day only; no baseline filter |

Re-entries inside the same count day never create or strengthen a pair.

### Arrival companies (Social → Groups)

Separate from recurring pairs. A **company** is at least 3 non-employee guests whose **first arrivals of the same count day** form one cluster that sits entirely inside **one minute** (earliest to latest under 60 seconds). A doorway chain that stretches past one minute is not a company. The same set of people on a later count day is one company with several dates, not a new company.

**Portrait size** is how many distinct other guests this person has arrived with inside that one-minute window, including pairs. Someone who only shows up in a single company is smaller. The largest portrait in a company is the **connector** when their reach is strictly higher than the others. One night is enough to list a company. It does not prove the people know each other.

The Groups list filters by size and opens one company. The graph draws those companies as separate clusters: each guest links to their nearest co-arrivals (k nearest neighbors), the connector links to several people in the company, and clusters are kept apart. The matrix stays the recurring-pair view.

## Review checklist (every overview / KPI change)

1. Does the **label** match the **formula** in RU and EN copy?
2. Does the chart **agree** with a sibling chart that uses the same unit (e.g. one-time % ≈ frequency “1”)?
3. Are we counting **visit-days**, not detections?
4. Did we avoid calling one-timers «Постоянные» / “returning regulars”?
5. Retail vs HoReCa: social thresholds differ; overview frequency rules are the same.
6. Update this file when definitions change.

Use skill **hostai-dashboard-metrics** when changing overview, KPI, frequency, demographics, or Social method notes.

## Cloud Run revisions (why a deploy can look like “nothing changed”)

A **revision** is one immutable snapshot of the analytics service (e.g. `hostai-visitor-admin-00021-jan`). Each run of `scripts/deploy_admin.sh` **builds a new image and creates a new revision**. It does **not** rewrite the old revision.

| Symptom | Usual cause | Not the cause |
|---------|-------------|----------------|
| Hard refresh still shows old labels / KPI math | **Traffic** still 100% on an older revision | Missing git merge, DB migrate, or Firestore resync |
| New revision exists but ACTIVE is empty / 0% | Deploy created the revision but did not shift traffic | “Build failed” |

**Incident (Nov 2026):** code with «Разовые / Повторные» was built into newer revisions (`00022`…), while **100% traffic stayed pinned** on `00021-jan` (tag `analytics`). Owners kept seeing «Постоянные». Fix = route traffic to the new revision — not a merge/migrate.

**Rule:** after every deploy, confirm:

```bash
gcloud run services describe hostai-visitor-admin --region=asia-south1 \
  --format='yaml(status.traffic,status.latestReadyRevisionName)'
```

`scripts/deploy_admin.sh` tags `analytics` **and** runs `update-traffic … =100` on the latest created revision so a successful build cannot sit unused.

Data path is separate: visits still come from Vision/Firestore export. A traffic pin does not mean history was lost.

## Load time / Overview lightness

Overview is intentionally light: KPI numbers + small charts + **16** top avatars. See **`PERFORMANCE.md`**.

- Sign-in (`/api/workspace`) loads venue meta only and warms a shared ~180d Vision export in the background.
- In-process export cache TTL **5 min**; hour-bucketed `since` so Overview / Guests / Social share one fetch.
- Frontend idle-prefetches Guests + Social after Overview lands.
- Deploy keeps `min-instances=1` to avoid cold-start on top of export latency.

Ideal later: HostAI Core materializes a 90d snapshot for &lt;100ms first paint (documented in `PERFORMANCE.md`, not required for current ship).

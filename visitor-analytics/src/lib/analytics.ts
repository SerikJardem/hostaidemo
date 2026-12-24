// Server-side analytics helpers shared by the API route handlers.
// Pure functions operating on plain rows; no Prisma imports to keep them testable.

import type {
  OverviewResponse,
  MetricDelta,
  NewReturningSplit,
  FrequencyBucket,
  TrendPoint,
  GuestProfile,
  GuestInsight,
  GuestVisitTimelineItem,
  SocialResponse,
  SocialNode,
  SocialEdge,
  ArrivalCompany,
  CompanyMember,
  SocialPairInsight,
  MatrixCell,
  EdgeStrength,
  GuestSegment,
  Demographics,
  CohortType,
  CohortSummary,
  Locale,
  TopVisitor,
  TimeCohort,
  LoyaltyStatus,
  ChurnRiskGuest,
  VisitorFlowSankey,
  VisitorFlowNode,
  VisitorFlowLink,
} from "./types";
import { COUNT_DAY_START_HOUR } from "./count-day";
import { previousRange } from "./date";
import { getDict, pluralRu, pluralEn } from "./i18n/server";

/** New-visitor window: first create/seen + 7 days. After that they are not "new". */
export const NEW_VISITOR_DAYS = 7;
const NEW_VISITOR_MS = NEW_VISITOR_DAYS * 86_400_000;

/** True while `asOf` is still within 7 days of first create / first seen. */
export function isNewVisitor(firstSeenAt: Date, asOf: Date): boolean {
  const age = asOf.getTime() - firstSeenAt.getTime();
  return Number.isFinite(age) && age >= 0 && age < NEW_VISITOR_MS;
}

/** Entity-resolution segment used for color coding. */
/**
 * Period behavior segment (aligned with overview frequency / Разовые·Повторные).
 * `visitCount` = visit-days in the selected window.
 * - new (Разовые): 1 visit-day
 * - returning (Повторные): 2–3 visit-days
 * - frequent (Частые): 4+ visit-days
 */
export function segmentOf(
  _firstSeenAt: Date,
  visitCount: number,
  _windowFrom: Date,
  _windowTo: Date,
): Exclude<GuestSegment, "employee"> {
  if (visitCount >= 4) return "frequent";
  if (visitCount >= 2) return "returning";
  return "new";
}

export interface VisitRow {
  id: string;
  guestId: string;
  venueId: string;
  enteredAt: Date;
  /** Per-visit CV gender when export provides it; otherwise undefined. */
  gender?: string | null;
  /** Per-visit CV age bucket when export provides it; otherwise undefined. */
  ageRange?: string | null;
}

export interface GuestRow {
  id: string;
  venueId: string;
  refCode: string;
  name: string;
  /** True when display_name was set by a human (not short_key fallback). */
  hasCustomName: boolean;
  photoUrl: string | null;
  comment: string;
  isEmployee: boolean;
  employeeSetBy: string | null;
  employeeSetAt: Date | null;
  firstSeenAt: Date;
  createdAt: Date;
  /** Gallery presence proxy (0/1) until export ships real etalon counts. */
  etalonCount: number;
  gender: string | null;
  ageRange: string | null;
}

/** Majority gender / modal age across visit detections; falls back to guest profile. */
export function aggregateGuestDemographics(
  guest: GuestRow,
  visits: VisitRow[],
): { gender: string | null; ageRange: string | null } {
  const genders: string[] = [];
  const ages: string[] = [];
  for (const v of visits) {
    const g = String(v.gender || "").trim().toLowerCase();
    if (g === "male" || g === "female") genders.push(g);
    const a = String(v.ageRange || "").trim();
    if (a) ages.push(a);
  }
  return {
    gender: modeOf(genders) ?? guest.gender,
    ageRange: modeOf(ages) ?? guest.ageRange,
  };
}

function modeOf(values: string[]): string | null {
  if (values.length === 0) return null;
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: string | null = null;
  let bestN = 0;
  for (const [k, n] of counts) {
    if (n > bestN) {
      best = k;
      bestN = n;
    }
  }
  return best;
}

/** Probability two random same-day arrivals fall within 30 minutes.
 *  Conservative estimate that accounts for lunch/dinner clustering. */
export const P_OVERLAP = 0.1;

/** Two arrivals within this many minutes count as a temporal coincidence (retail default). */
export const COINCIDENCE_MINUTES = 30;

/** Shared-day count to list a pair on the Social graph (retail default). */
export const SOCIAL_MIN_SHARED_DATES = 3;

export type SocialPairOptions = {
  /** Arrival gap threshold in minutes. */
  coincidenceMinutes: number;
  /** If true, require gap strictly &lt; coincidenceMinutes (HoReCa: &lt;1 min). */
  strictLessThan?: boolean;
  /** Minimum coincidence days to qualify for the Social graph. */
  minSharedDates: number;
};

export const SOCIAL_RETAIL: SocialPairOptions = {
  coincidenceMinutes: COINCIDENCE_MINUTES,
  minSharedDates: SOCIAL_MIN_SHARED_DATES,
};

/**
 * A company is everyone whose first arrival of the count day falls inside this span.
 * One minute on every venue: a wider window chains a busy entrance into one blob.
 */
export const COMPANY_SPAN_MS = 60_000;

/** HoReCa: 2 same-day overlaps with arrivals &lt; 1 minute apart. */
export const SOCIAL_HORECA: SocialPairOptions = {
  coincidenceMinutes: 1,
  strictLessThan: true,
  minSharedDates: 2,
};

const HORECA_VENUE_IDS = new Set([
  "hookahplace-estet-2",
  "ng-7hills",
  "ng-markova",
  "shishka-markova",
]);

export function socialOptionsForVenue(
  productLine?: string | null,
  venueId?: string | null,
): SocialPairOptions {
  const line = String(productLine || "").toLowerCase();
  if (line === "horeca") return SOCIAL_HORECA;
  if (venueId && HORECA_VENUE_IDS.has(String(venueId))) return SOCIAL_HORECA;
  return SOCIAL_RETAIL;
}

export function withinCoincidence(diffMinutes: number, opts: SocialPairOptions): boolean {
  return opts.strictLessThan
    ? diffMinutes < opts.coincidenceMinutes
    : diffMinutes <= opts.coincidenceMinutes;
}

/** Scale baseline P(overlap) with the coincidence window width. */
export function overlapProbability(opts: SocialPairOptions): number {
  const width = Math.max(opts.coincidenceMinutes, 1 / 60);
  return P_OVERLAP * (width / COINCIDENCE_MINUTES);
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

function delta(a: MetricDelta): { abs: number | null; pct: number | null } {
  if (a.previous === null) return { abs: null, pct: null };
  const abs = a.current - a.previous;
  const pct = a.previous === 0 ? null : Math.round((abs / a.previous) * 100);
  return { abs, pct };
}

export function makeMetric(current: number, previous: number | null): MetricDelta {
  const d = delta({ current, previous });
  return { current, previous, delta: d.abs, deltaPct: d.pct };
}

/** Venue zone for visit-day credits (production + demo). */
export const VENUE_TZ = "Asia/Almaty";
export { COUNT_DAY_START_HOUR };

type ZonedParts = { y: number; mo: number; d: number; h: number; mi: number; s: number; ms: number };

function zonedParts(d: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const grab = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    y: grab("year"),
    mo: grab("month"),
    d: grab("day"),
    h: grab("hour"),
    mi: grab("minute"),
    s: grab("second"),
    ms: 0,
  };
}

/** Wall-clock local time in `timeZone` → UTC Date. */
function zonedWallTimeToUtc(wall: string, timeZone: string): Date {
  const m = wall.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?$/);
  if (!m) throw new Error(`bad wall time: ${wall}`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const h = Number(m[4]);
  const mi = Number(m[5]);
  const s = Number(m[6]);
  const ms = m[7] ? Number(m[7].padEnd(3, "0").slice(0, 3)) : 0;
  let utc = Date.UTC(y, mo - 1, d, h, mi, s, ms);
  for (let i = 0; i < 4; i++) {
    const p = zonedParts(new Date(utc), timeZone);
    const asLocal = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s, p.ms);
    const want = Date.UTC(y, mo - 1, d, h, mi, s, ms);
    utc -= asLocal - want;
  }
  return new Date(utc);
}

/** Deduplicate to one (earliest) arrival per guest per count day (06:00–06:00). */
export function dedupePerDay(
  visits: VisitRow[],
  timeZone: string = VENUE_TZ,
): Map<string, Map<string, Date>> {
  // outer: guestId -> inner: yyyy-MM-dd -> earliest Date
  const byGuest = new Map<string, Map<string, Date>>();
  for (const v of visits) {
    if (!byGuest.has(v.guestId)) byGuest.set(v.guestId, new Map());
    const inner = byGuest.get(v.guestId)!;
    const key = toDayKey(v.enteredAt, timeZone);
    const existing = inner.get(key);
    if (!existing || v.enteredAt < existing) inner.set(key, v.enteredAt);
  }
  return byGuest;
}

/** One credit per person per count day (06:00–06:00 Asia/Almaty) — insight unit. */
export function visitDayCounts(
  visits: VisitRow[],
  timeZone: string = VENUE_TZ,
): Map<string, number> {
  const byGuest = dedupePerDay(visits, timeZone);
  const counts = new Map<string, number>();
  for (const [guestId, days] of byGuest) counts.set(guestId, days.size);
  return counts;
}

/** Flatten to one representative (earliest) VisitRow per guest-day. */
export function visitsAsVisitDays(
  visits: VisitRow[],
  timeZone: string = VENUE_TZ,
): VisitRow[] {
  const byGuest = dedupePerDay(visits, timeZone);
  const venueByGuest = new Map<string, string>();
  for (const v of visits) {
    if (!venueByGuest.has(v.guestId)) venueByGuest.set(v.guestId, v.venueId);
  }
  const out: VisitRow[] = [];
  for (const [guestId, days] of byGuest) {
    for (const [dayKey, enteredAt] of days) {
      out.push({
        id: `${guestId}_${dayKey}`,
        guestId,
        venueId: venueByGuest.get(guestId) || "",
        enteredAt,
      });
    }
  }
  return out;
}

/** Calendar date in the venue zone. Hourly axes use this; visit credits do not. */
export function toCalendarDayKey(d: Date, timeZone: string = VENUE_TZ): string {
  const p = zonedParts(d, timeZone);
  return `${p.y}-${String(p.mo).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/** Count-day label: calendar date of the 06:00 that opened the window containing `d`. */
export function toDayKey(d: Date, timeZone: string = VENUE_TZ): string {
  const shifted = new Date(d.getTime() - COUNT_DAY_START_HOUR * 3_600_000);
  return toCalendarDayKey(shifted, timeZone);
}

export function toHourInZone(d: Date, timeZone: string = VENUE_TZ): number {
  return zonedParts(d, timeZone).h % 24;
}

/** Sunday=0 … Saturday=6 in the venue timezone (matches Date#getDay). */
export function toWeekdayInZone(d: Date, timeZone: string = VENUE_TZ): number {
  const wd = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(d);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[wd] ?? 0;
}

interface CadenceRow {
  guestId: string;
  cadence: number;
  daysSince: number;
  last: Date;
  visitDays: number;
  atRisk: boolean;
}

/**
 * Cadence = median days between last ≤8 visit-day gaps (needs ≥3 distinct days).
 * At risk when days_since_last > 1.5 × cadence.
 */
function cadenceRows(
  visits: VisitRow[],
  guests: Map<string, GuestRow>,
  asOf: Date,
): CadenceRow[] {
  const byGuest = dedupePerDay(visits);
  const rows: CadenceRow[] = [];
  for (const [guestId, days] of byGuest) {
    const g = guests.get(guestId);
    if (!g || g.isEmployee) continue;
    const dayTimes = [...days.values()].sort((a, b) => a.getTime() - b.getTime());
    if (dayTimes.length < 3) continue;
    const gaps: number[] = [];
    for (let i = 1; i < dayTimes.length; i++) {
      const gap = (dayTimes[i].getTime() - dayTimes[i - 1].getTime()) / 86400000;
      if (gap > 0) gaps.push(gap);
    }
    const recent = gaps.slice(-8);
    if (recent.length < 2) continue;
    const cadence = median(recent.map((x) => Math.round(x * 10) / 10));
    if (cadence <= 0) continue;
    const last = dayTimes[dayTimes.length - 1];
    const daysSince = (asOf.getTime() - last.getTime()) / 86400000;
    rows.push({
      guestId,
      cadence,
      daysSince,
      last,
      visitDays: dayTimes.length,
      atRisk: daysSince > cadence * 1.5,
    });
  }
  return rows;
}

/** Headline percentage. Uses the same rows as `listChurnRisk`. */
export function computeChurnRisk(
  visits: VisitRow[],
  guests: Map<string, GuestRow>,
  asOf: Date = new Date(),
): { pct: number; atRisk: number; withCadence: number; medianCadenceDays: number | null } {
  const rows = cadenceRows(visits, guests, asOf);
  const atRisk = rows.filter((r) => r.atRisk).length;
  const pct = rows.length ? Math.round((atRisk / rows.length) * 100) : 0;
  return {
    pct,
    atRisk,
    withCadence: rows.length,
    medianCadenceDays: rows.length ? median(rows.map((r) => r.cadence)) : null,
  };
}

/** Guests in the churn-risk zone, most overdue rhythm first. */
export function listChurnRisk(
  visits: VisitRow[],
  guests: Map<string, GuestRow>,
  asOf: Date = new Date(),
  limit = 8,
): ChurnRiskGuest[] {
  return cadenceRows(visits, guests, asOf)
    .filter((r) => r.atRisk)
    .sort((a, b) => b.daysSince / b.cadence - a.daysSince / a.cadence)
    .slice(0, limit)
    .map((r) => {
      const g = guests.get(r.guestId)!;
      return {
        id: g.id,
        refCode: g.refCode,
        name: g.name,
        hasCustomName: g.hasCustomName,
        photoUrl: g.photoUrl,
        cadenceDays: Math.round(r.cadence * 10) / 10,
        daysSince: Math.max(0, Math.round(r.daysSince)),
        lastVisit: r.last.toISOString(),
        visitDays: r.visitDays,
      };
    });
}

/* ------------------------------ Overview ------------------------------ */

export function buildOverview(
  visits: VisitRow[],
  guests: Map<string, GuestRow>,
  windowFromISO: string,
  windowToISO: string,
  prevVisits: VisitRow[],
  locale: Locale = "ru",
  trendGranularityOverride?: "hour" | "day" | "week",
): OverviewResponse {
  const d = getDict(locale);
  const [from, to] = isoToDates(windowFromISO, windowToISO);
  const activeVisits = visits.filter((v) => v.enteredAt >= from && v.enteredAt <= to);
  // Insight unit: one credit per person per count day, 06:00–06:00 Asia/Almaty.
  const activeVisitDays = visitsAsVisitDays(activeVisits).filter(
    (v) => !guests.get(v.guestId)?.isEmployee,
  );
  const activeGuestIds = new Set(activeVisitDays.map((v) => v.guestId));

  // unique guests (non-employee already filtered by query, but double-check)
  let uniqueGuests = 0;
  for (const id of activeGuestIds) {
    const g = guests.get(id);
    if (g && !g.isEmployee) uniqueGuests++;
  }
  const totalVisits = activeVisitDays.length;

  // Period behavior (not face age): 1 visit-day = one-time, ≥2 = repeaters.
  // Aligns with frequency chart; do not call one-timers «Постоянные».
  const visitCountsForSplit = visitDayCounts(activeVisits);
  let newGuests = 0; // one-time in period (разовые)
  let returningGuests = 0; // ≥2 visit-days (повторные)
  for (const id of activeGuestIds) {
    const g = guests.get(id);
    if (!g || g.isEmployee) continue;
    const days = visitCountsForSplit.get(id) ?? 0;
    if (days >= 2) returningGuests++;
    else newGuests++;
  }
  const total = newGuests + returningGuests;
  const split: NewReturningSplit = {
    newGuests,
    returningGuests,
    total,
    newShare: total ? newGuests / total : 0,
    returningShare: total ? returningGuests / total : 0,
  };

  // previous period metrics
  const prev = previousRange(windowFromISO, windowToISO);
  const [prevFrom, prevTo] = isoToDates(prev.from, prev.to);
  const prevActive = prevVisits.filter((v) => v.enteredAt >= prevFrom && v.enteredAt <= prevTo);
  const prevVisitDays = visitsAsVisitDays(prevActive).filter(
    (v) => !guests.get(v.guestId)?.isEmployee,
  );
  const prevGuestIds = new Set(prevVisitDays.map((v) => v.guestId));
  const prevVisitCounts = visitDayCounts(prevActive);
  let prevUnique = 0;
  let prevVisitsCount = 0;
  let prevNew = 0;
  let prevReturning = 0;
  for (const id of prevGuestIds) {
    const g = guests.get(id);
    if (!g || g.isEmployee) continue;
    prevUnique++;
    if ((prevVisitCounts.get(id) ?? 0) >= 2) prevReturning++;
    else prevNew++;
  }
  prevVisitsCount = prevVisitDays.length;

  // Always compare to the equal-length previous window (0 is a valid baseline).
  // "нет данных" only when history was not loaded into prevVisits at all.
  const historyLoaded = prevVisits.length > 0 || activeVisits.length === 0;
  const hasComparison = historyLoaded;

  // frequency distribution — distinct visiting days per person
  const visitCounts = visitDayCounts(activeVisits);
  for (const id of [...visitCounts.keys()]) {
    if (guests.get(id)?.isEmployee) visitCounts.delete(id);
  }
  const buckets: Record<FrequencyBucket["bucket"], number> = { "1": 0, "2-3": 0, "4+": 0 };
  for (const c of visitCounts.values()) {
    if (c === 1) buckets["1"]++;
    else if (c <= 3) buckets["2-3"]++;
    else buckets["4+"]++;
  }
  const frequency: FrequencyBucket[] = [
    { bucket: "1", label: d.overview.charts.freq1, count: buckets["1"] },
    { bucket: "2-3", label: d.overview.charts.freq23, count: buckets["2-3"] },
    { bucket: "4+", label: d.overview.charts.freq4plus, count: buckets["4+"] },
  ];

  // trend: per day for <=30d, per week for 90d (unless overridden by request)
  const days = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  const autoGranularity: "day" | "week" = days > 35 ? "week" : "day";
  const granularity = trendGranularityOverride ?? autoGranularity;
  const trend: TrendPoint[] = buildTrend(activeVisits, guests, from, to, granularity, prevActive, prevFrom, prevTo);

  // CV-derived demographics for visitors in the period.
  const demographics = computeDemographics(activeGuestIds, guests);
  const hasDemographics = demographics.gender.total > 0;

  const visitorFlow = buildVisitorFlow(
    activeVisitDays,
    guests,
    visitCounts,
    prevGuestIds,
    from,
    to,
    locale,
  );

  // Use all available visits for cadence (history beyond the selected window matters).
  const churnRisk = computeChurnRisk(visits, guests, to);

  return {
    range: { from: windowFromISO, to: windowToISO },
    uniqueGuests: makeMetric(uniqueGuests, hasComparison ? prevUnique : null),
    totalVisits: makeMetric(totalVisits, hasComparison ? prevVisitsCount : null),
    newVsReturning: split,
    newVsReturningPrev: hasComparison
      ? { newGuests: prevNew, returningGuests: prevReturning }
      : null,
    frequency,
    trend,
    trendGranularity: granularity,
    hasComparison,
    demographics,
    hasDemographics,
    visitorFlow,
    churnRisk,
    emptyReason: null,
  };
}

/**
 * Sankey paths: segment → time-of-day → loyalty.
 * Best overview for managers: who the audience is, when they come, how sticky they are.
 */
export function buildVisitorFlow(
  activeVisits: VisitRow[],
  guests: Map<string, GuestRow>,
  visitCounts: Map<string, number>,
  prevGuestIds: Set<string>,
  from: Date,
  to: Date,
  locale: Locale = "ru",
): VisitorFlowSankey {
  const d = getDict(locale);
  const s = d.overview.charts.sankey;

  const hourCounts = new Map<string, Map<number, number>>();
  for (const v of activeVisits) {
    const g = guests.get(v.guestId);
    if (!g || g.isEmployee) continue;
    if (!hourCounts.has(v.guestId)) hourCounts.set(v.guestId, new Map());
    const hm = hourCounts.get(v.guestId)!;
    const h = toHourInZone(v.enteredAt);
    hm.set(h, (hm.get(h) ?? 0) + 1);
  }

  type SegKey = "new" | "returning" | "frequent";
  type TimeKey = TimeCohort;
  type LoyKey = LoyaltyStatus;

  const linkAB = new Map<string, number>(); // seg|time
  const linkBC = new Map<string, number>(); // time|loy
  let totalVisitors = 0;

  for (const [id, vc] of visitCounts) {
    const g = guests.get(id);
    if (!g || g.isEmployee) continue;
    totalVisitors++;
    const seg = segmentOf(g.firstSeenAt, vc, from, to) as SegKey;
    const time = classifyTimeCohort(hourCounts.get(id) ?? new Map());
    // Loyalty = period continuity (not face age): new in window vs seen in previous window.
    const firstInPeriod = g.firstSeenAt >= from && g.firstSeenAt <= to;
    const inPrev = prevGuestIds.has(id);
    const loy: LoyKey = firstInPeriod ? "newcomer" : inPrev ? "returning" : "regular";

    const ab = `${seg}|${time}`;
    const bc = `${time}|${loy}`;
    linkAB.set(ab, (linkAB.get(ab) ?? 0) + 1);
    linkBC.set(bc, (linkBC.get(bc) ?? 0) + 1);
  }

  const segOrder: SegKey[] = ["new", "returning", "frequent"];
  const timeOrder: TimeKey[] = ["daytime", "evening", "mixed"];
  const loyOrder: LoyKey[] = ["newcomer", "returning", "regular"];

  const segLabel: Record<SegKey, string> = {
    new: s.segNew,
    returning: s.segReturning,
    frequent: s.segFrequent,
  };
  const timeLabel: Record<TimeKey, string> = {
    daytime: s.timeDaytime,
    evening: s.timeEvening,
    mixed: s.timeMixed,
  };
  const loyLabel: Record<LoyKey, string> = {
    newcomer: s.loyNewcomer,
    returning: s.loyReturning,
    regular: s.loyRegular,
  };

  const usedSeg = new Set<SegKey>();
  const usedTime = new Set<TimeKey>();
  const usedLoy = new Set<LoyKey>();
  for (const key of linkAB.keys()) {
    const [a, b] = key.split("|") as [SegKey, TimeKey];
    usedSeg.add(a);
    usedTime.add(b);
  }
  for (const key of linkBC.keys()) {
    const [b, c] = key.split("|") as [TimeKey, LoyKey];
    usedTime.add(b);
    usedLoy.add(c);
  }

  const nodes: VisitorFlowNode[] = [
    ...segOrder.filter((k) => usedSeg.has(k)).map((id) => ({ id: `seg:${id}`, label: segLabel[id], column: 0 as const })),
    ...timeOrder.filter((k) => usedTime.has(k)).map((id) => ({ id: `time:${id}`, label: timeLabel[id], column: 1 as const })),
    ...loyOrder.filter((k) => usedLoy.has(k)).map((id) => ({ id: `loy:${id}`, label: loyLabel[id], column: 2 as const })),
  ];

  const links: VisitorFlowLink[] = [];
  for (const [key, value] of linkAB) {
    if (value <= 0) continue;
    const [a, b] = key.split("|") as [SegKey, TimeKey];
    links.push({ source: `seg:${a}`, target: `time:${b}`, value });
  }
  for (const [key, value] of linkBC) {
    if (value <= 0) continue;
    const [b, c] = key.split("|") as [TimeKey, LoyKey];
    links.push({ source: `time:${b}`, target: `loy:${c}`, value });
  }

  return { nodes, links, totalVisitors };
}

const AGE_RANGE_ORDER = ["18-25", "26-35", "36-45", "46-55", "56+"];

function computeDemographics(activeGuestIds: Set<string>, guests: Map<string, GuestRow>): Demographics {
  let male = 0;
  let female = 0;
  let unknownGender = 0;
  let withAge = 0;
  const byAgeRange = new Map<string, { male: number; female: number; unknown: number }>();
  for (const range of AGE_RANGE_ORDER) byAgeRange.set(range, { male: 0, female: 0, unknown: 0 });

  for (const id of activeGuestIds) {
    const g = guests.get(id);
    if (!g || g.isEmployee) continue;

    // Gender and age are independent fields — missing one must not hide the other.
    if (g.gender === "male") male++;
    else if (g.gender === "female") female++;
    else unknownGender++;

    const ageBucket = g.ageRange && byAgeRange.has(g.ageRange) ? byAgeRange.get(g.ageRange)! : null;
    if (!ageBucket) continue;
    withAge++;
    if (g.gender === "male") ageBucket.male++;
    else if (g.gender === "female") ageBucket.female++;
    else ageBucket.unknown++;
  }

  const total = male + female + unknownGender;
  const ageGroups = AGE_RANGE_ORDER.map((range) => {
    const v = byAgeRange.get(range)!;
    return {
      range,
      male: v.male,
      female: v.female,
      unknown: v.unknown,
      total: v.male + v.female + v.unknown,
    };
  });

  return {
    gender: { male, female, unknown: unknownGender, total },
    ageGroups,
    coverage: total > 0 ? (male + female) / total : 0,
    ageCoverage: total > 0 ? withAge / total : 0,
  };
}

function buildTrend(
  visits: VisitRow[],
  guests: Map<string, GuestRow>,
  from: Date,
  to: Date,
  granularity: "hour" | "day" | "week",
  prevVisits: VisitRow[],
  prevFrom: Date,
  prevTo: Date,
): TrendPoint[] {
  const bucketGuests = (list: VisitRow[], bucketStart: Date, bucketEnd: Date) => {
    const set = new Set<string>();
    for (const v of list) {
      const g = guests.get(v.guestId);
      if (!g || g.isEmployee) continue;
      if (v.enteredAt >= bucketStart && v.enteredAt <= bucketEnd) set.add(v.guestId);
    }
    return set.size;
  };

  const out: TrendPoint[] = [];
  if (granularity === "hour") {
    // Hourly buckets across the whole window. date = "yyyy-MM-ddTHH:00"
    const hourMs = 3600000;
    const span = Math.max(1, Math.round((to.getTime() - from.getTime()) / hourMs));
    const prevSpan = Math.max(1, Math.round((prevTo.getTime() - prevFrom.getTime()) / hourMs));
    for (let i = 0; i < span; i++) {
      const s = new Date(from.getTime() + i * hourMs);
      const e = new Date(s.getTime() + hourMs - 1);
      const current = bucketGuests(visits, s, e);
      let previous: number | null = null;
      if (i < prevSpan) {
        const ps = new Date(prevFrom.getTime() + i * hourMs);
        const pe = new Date(ps.getTime() + hourMs - 1);
        previous = bucketGuests(prevVisits, ps, pe);
      }
      out.push({
        date: `${toCalendarDayKey(s)}T${String(toHourInZone(s)).padStart(2, "0")}:00`,
        current,
        previous,
      });
    }
  } else if (granularity === "day") {
    const dayMs = 86400000;
    const span = Math.max(1, Math.round((to.getTime() - from.getTime()) / dayMs));
    const prevSpan = Math.max(1, Math.round((prevTo.getTime() - prevFrom.getTime()) / dayMs));
    for (let i = 0; i < span; i++) {
      const s = new Date(from.getTime() + i * dayMs);
      const e = new Date(Math.min(s.getTime() + dayMs - 1, to.getTime()));
      const current = bucketGuests(visits, s, e);
      let previous: number | null = null;
      if (i < prevSpan) {
        const ps = new Date(prevFrom.getTime() + i * dayMs);
        const pe = new Date(Math.min(ps.getTime() + dayMs - 1, prevTo.getTime()));
        previous = bucketGuests(prevVisits, ps, pe);
      }
      out.push({ date: toDayKey(s), current, previous });
    }
  } else {
    // weekly buckets, aligned to from
    const weekMs = 7 * 86400000;
    const span = Math.max(1, Math.ceil((to.getTime() - from.getTime()) / weekMs));
    const prevSpan = Math.max(1, Math.ceil((prevTo.getTime() - prevFrom.getTime()) / weekMs));
    for (let i = 0; i < span; i++) {
      const s = new Date(from.getTime() + i * weekMs);
      const e = new Date(Math.min(s.getTime() + weekMs - 1, to.getTime()));
      const current = bucketGuests(visits, s, e);
      let previous: number | null = null;
      if (i < prevSpan) {
        const ps = new Date(prevFrom.getTime() + i * weekMs);
        const pe = new Date(Math.min(ps.getTime() + weekMs - 1, prevTo.getTime()));
        previous = bucketGuests(prevVisits, ps, pe);
      }
      out.push({ date: toDayKey(s), current, previous });
    }
  }
  return out;
}

function addCalendarDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, "0")}-${String(utc.getUTCDate()).padStart(2, "0")}`;
}

export function isoToDates(
  fromISO: string,
  toISO: string,
  timeZone: string = VENUE_TZ,
): [Date, Date] {
  const open = `${String(COUNT_DAY_START_HOUR).padStart(2, "0")}:00:00.000`;
  const from = zonedWallTimeToUtc(`${fromISO}T${open}`, timeZone);
  // Inclusive end = next count-day open − 1ms (06:00 the morning after `toISO`).
  const nextMorning = zonedWallTimeToUtc(`${addCalendarDays(toISO, 1)}T${open}`, timeZone);
  const to = new Date(nextMorning.getTime() - 1);
  return [from, to];
}

/* ----------------------------- Top visitors ----------------------------- */

/** Classify time cohort from hour distribution. */
function classifyTimeCohort(hours: Map<number, number>): TimeCohort {
  let total = 0;
  let daytime = 0;
  let evening = 0;
  for (const [h, c] of hours) {
    total += c;
    if (h >= 11 && h <= 16) daytime += c;
    else if (h >= 17 && h <= 23) evening += c;
  }
  if (total === 0) return "mixed";
  if (daytime / total >= 0.6) return "daytime";
  if (evening / total >= 0.6) return "evening";
  return "mixed";
}

/**
 * Ranked Top Visitors for the Overview panel.
 * Ranked by visit frequency (tiebreak: distinct days).
 */
export function buildTopVisitors(
  visits: VisitRow[],
  guests: Map<string, GuestRow>,
  windowFromISO: string,
  windowToISO: string,
  locale: Locale = "ru",
  limit = 10,
): TopVisitor[] {
  void locale;
  const [from, to] = isoToDates(windowFromISO, windowToISO);
  const prev = previousRange(windowFromISO, windowToISO);
  const [prevFrom, prevTo] = isoToDates(prev.from, prev.to);

  const currentVisits = visits.filter((v) => v.enteredAt >= from && v.enteredAt <= to);
  const prevVisits = visits.filter((v) => v.enteredAt >= prevFrom && v.enteredAt <= prevTo);
  const currentDays = visitsAsVisitDays(currentVisits).filter(
    (v) => !guests.get(v.guestId)?.isEmployee,
  );

  const visitCount = visitDayCounts(currentVisits);
  for (const id of [...visitCount.keys()]) {
    if (guests.get(id)?.isEmployee) visitCount.delete(id);
  }
  const hourCounts = new Map<string, Map<number, number>>();
  const lastVisit = new Map<string, Date>();
  for (const v of currentDays) {
    const h = toHourInZone(v.enteredAt);
    if (!hourCounts.has(v.guestId)) hourCounts.set(v.guestId, new Map());
    const hm = hourCounts.get(v.guestId)!;
    hm.set(h, (hm.get(h) ?? 0) + 1);
    const cur = lastVisit.get(v.guestId);
    if (!cur || v.enteredAt > cur) lastVisit.set(v.guestId, v.enteredAt);
  }
  // lastVisit should reflect the latest detection, not only earliest-of-day
  for (const v of currentVisits) {
    if (guests.get(v.guestId)?.isEmployee) continue;
    const cur = lastVisit.get(v.guestId);
    if (!cur || v.enteredAt > cur) lastVisit.set(v.guestId, v.enteredAt);
  }

  const prevGuestIds = new Set(
    visitsAsVisitDays(prevVisits)
      .filter((v) => !guests.get(v.guestId)?.isEmployee)
      .map((v) => v.guestId),
  );

  return [...visitCount.entries()]
    .map(([id, vc]) => {
      const g = guests.get(id)!;
      const hours = hourCounts.get(id) ?? new Map<number, number>();
      let typicalHour = 0;
      let maxH = 0;
      for (const [h, c] of hours) {
        if (c > maxH) {
          maxH = c;
          typicalHour = h;
        }
      }
      const timeCohort = classifyTimeCohort(hours);
      const inPrev = prevGuestIds.has(id);
      const isNew = isNewVisitor(g.firstSeenAt, to);
      const loyaltyStatus: LoyaltyStatus = isNew ? "newcomer" : inPrev ? "returning" : "regular";
      const seg = g.isEmployee ? "employee" : segmentOf(g.firstSeenAt, vc, from, to);
      // With visit-day credits, visitCount === distinct visiting days.
      const distinctDays = vc;
      return {
        id,
        refCode: g.refCode,
        name: g.name,
        hasCustomName: g.hasCustomName,
        photoUrl: g.photoUrl,
        visitCount: vc,
        totalVisitCount: vc,
        lastVisit: lastVisit.get(id)?.toISOString() ?? null,
        firstSeenAt: g.firstSeenAt.toISOString(),
        isNew,
        segment: seg,
        timeCohort,
        loyaltyStatus,
        typicalHour,
        distinctDays,
        gender: g.gender,
        ageRange: g.ageRange,
      } satisfies TopVisitor;
    })
    .sort((a, b) => b.visitCount - a.visitCount || b.distinctDays - a.distinctDays)
    .slice(0, limit);
}

/* ----------------------------- Guest profile ----------------------------- */

export function buildGuestProfile(
  guest: GuestRow,
  venueName: string,
  windowVisits: VisitRow[],
  allVisits: VisitRow[],
  windowFromISO: string,
  windowToISO: string,
  locale: Locale = "ru",
): GuestProfile {
  const d = getDict(locale);
  const [from, to] = isoToDates(windowFromISO, windowToISO);
  const inWindowDays = visitsAsVisitDays(
    windowVisits.filter((v) => v.enteredAt >= from && v.enteredAt <= to),
  ).sort((a, b) => b.enteredAt.getTime() - a.enteredAt.getTime());
  const allDays = visitsAsVisitDays(allVisits).sort(
    (a, b) => b.enteredAt.getTime() - a.enteredAt.getTime(),
  );
  const all = allVisits.sort((a, b) => b.enteredAt.getTime() - a.enteredAt.getTime());
  const visitCount = inWindowDays.length;
  const totalVisitCount = allDays.length;
  const lastVisit = all[0]?.enteredAt.toISOString() ?? null;
  const isNew = isNewVisitor(guest.firstSeenAt, to);

  // timeline: one row per visiting day (most recent 20 in window)
  const timeline: GuestVisitTimelineItem[] = inWindowDays
    .slice(0, 20)
    .map((v) => ({ id: v.id, enteredAt: v.enteredAt.toISOString() }));

  // top weekdays (window) — labels are localized short codes
  const wdShort = d.profile.weekdayShort;
  const wdCounts = new Array(7).fill(0);
  for (const v of inWindowDays) wdCounts[toWeekdayInZone(v.enteredAt)]++;
  const topWeekdays = wdCounts
    .map((count, idx) => ({ label: wdShort[idx], count }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  // top hours (window) — earliest arrival that day
  const hourCounts = new Map<number, number>();
  for (const v of inWindowDays) {
    const h = toHourInZone(v.enteredAt);
    hourCounts.set(h, (hourCounts.get(h) ?? 0) + 1);
  }
  const topHours = [...hourCounts.entries()]
    .map(([h, count]) => ({ label: `${String(h).padStart(2, "0")}:00`, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const insights: GuestInsight[] = [];
  const days = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  if (visitCount > 0) {
    const times = locale === "ru"
      ? pluralRu(visitCount, d.profile.insights.timesOne, d.profile.insights.timesFew, d.profile.insights.timesMany)
      : pluralEn(visitCount, d.profile.insights.timesOne, d.profile.insights.timesFew);
    insights.push({
      text: d.profile.insights.visitsTpl
        .replace("{n}", String(visitCount))
        .replace("{times}", times)
        .replace("{days}", String(days)),
      tone: "neutral",
    });
  }
  if (topWeekdays.length && topWeekdays[0].count >= 2) {
    const dayFull = d.profile.weekdaysFull[topWeekdays[0].label as keyof typeof d.profile.weekdaysFull] ?? topWeekdays[0].label;
    insights.push({ text: d.profile.insights.weekdayTpl.replace("{day}", dayFull), tone: "info" });
  }
  if (topHours.length) {
    insights.push({ text: d.profile.insights.timeTpl.replace("{time}", topHours[0].label), tone: "info" });
  }
  if (lastVisit) {
    const diffDays = Math.floor((Date.now() - new Date(lastVisit).getTime()) / 86400000);
    if (diffDays === 0) insights.push({ text: d.profile.insights.today, tone: "positive" });
    else if (diffDays === 1) insights.push({ text: d.profile.insights.yesterday, tone: "neutral" });
    else insights.push({ text: d.profile.insights.daysAgo.replace("{n}", String(diffDays)), tone: "neutral" });
  }

  return {
    id: guest.id,
    refCode: guest.refCode,
    name: guest.name,
    photoUrl: guest.photoUrl,
    venueName,
    isEmployee: guest.isEmployee,
    employeeSetBy: guest.employeeSetBy,
    employeeSetAt: guest.employeeSetAt?.toISOString() ?? null,
    firstSeenAt: guest.firstSeenAt.toISOString(),
    lastVisit,
    visitCount,
    totalVisitCount,
    isNew,
    timeline,
    topWeekdays,
    topHours,
    insights,
  };
}

/* ------------------------------- Social ------------------------------- */

interface PairMatch {
  a: string;
  b: string;
  dates: { date: string; aTime: Date; bTime: Date; diff: number }[];
}

/**
 * Social binding uses only each guest's first arrival in a count day (06:00–06:00).
 * Later re-entries in that same window never create or strengthen a pair.
 */
export function computePairs(
  visits: VisitRow[],
  guests: Map<string, GuestRow>,
  _windowDays: number,
  pairOpts: SocialPairOptions = SOCIAL_RETAIL,
): PairMatch[] {
  // Collapse to first visit of day before any coincidence check.
  const firstOfDay = visitsAsVisitDays(visits);
  const dateGuests = new Map<string, { guestId: string; time: Date }[]>();
  for (const v of firstOfDay) {
    const dayKey = toDayKey(v.enteredAt);
    if (!dateGuests.has(dayKey)) dateGuests.set(dayKey, []);
    dateGuests.get(dayKey)!.push({ guestId: v.guestId, time: v.enteredAt });
  }
  const pairs = new Map<string, PairMatch>();
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const roundDiff = (diff: number) =>
    pairOpts.coincidenceMinutes <= 1 ? Math.round(diff * 10) / 10 : Math.round(diff);
  for (const [, list] of dateGuests) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const g1 = list[i];
        const g2 = list[j];
        // skip employees
        if (guests.get(g1.guestId)?.isEmployee || guests.get(g2.guestId)?.isEmployee) continue;
        const diff = Math.abs(g1.time.getTime() - g2.time.getTime()) / 60000;
        if (withinCoincidence(diff, pairOpts)) {
          const k = key(g1.guestId, g2.guestId);
          if (!pairs.has(k)) pairs.set(k, { a: g1.guestId, b: g2.guestId, dates: [] });
          const pm = pairs.get(k)!;
          const [a, b, aTime, bTime] =
            g1.guestId === pm.a ? [g1, g2, g1.time, g2.time] : [g2, g1, g2.time, g1.time];
          pm.dates.push({ date: toDayKey(aTime), aTime, bTime, diff: roundDiff(diff) });
        }
      }
    }
  }
  return [...pairs.values()];
}

interface QualifyingPair extends PairMatch {
  sharedDates: number;
  medianMinutes: number;
  topWeekdays: string[];
  strength: EdgeStrength;
  baselineRatio: number | null;
  cohort: CohortType;
}

/**
 * Classify a pair's behavioral cohort from the arrival times of their matching dates.
 * These are hypotheses based on time-of-day + weekday patterns, NOT confirmed relationships.
 *  - colleagues: weekday lunch (12:00-15:00)
 *  - friends:    evening (18:00-23:00)
 *  - family:     weekend daytime (11:00-17:00)
 *  - unclassified: mixed or no dominant pattern
 */
function classifyCohort(dates: { aTime: Date }[]): CohortType {
  if (dates.length === 0) return "unclassified";
  let weekdayLunch = 0;
  let evening = 0;
  let weekendDay = 0;
  for (const d of dates) {
    const t = d.aTime;
    const day = t.getDay(); // 0=Sun, 6=Sat
    const hour = t.getHours();
    const isWeekend = day === 0 || day === 6;
    if (!isWeekend && hour >= 12 && hour < 15) weekdayLunch++;
    else if (hour >= 18 && hour <= 23) evening++;
    else if (isWeekend && hour >= 11 && hour < 17) weekendDay++;
  }
  const n = dates.length;
  if (weekdayLunch / n >= 0.6) return "colleagues";
  if (evening / n >= 0.6) return "friends";
  if (weekendDay / n >= 0.6) return "family";
  return "unclassified";
}

interface DayArrival {
  guestId: string;
  time: Date;
}

/**
 * Companies of people who arrived together, plus how many distinct people each guest meets.
 * A company is a connected set of first-of-day arrivals that all sit inside one minute.
 * A chain that stretches past one minute is not a company. Pairs still count toward reach.
 */
export function buildArrivalCompanies(
  visits: VisitRow[],
  guests: Map<string, GuestRow>,
  from: Date,
  to: Date,
): ArrivalCompany[] {
  const byDay = new Map<string, DayArrival[]>();
  for (const v of visitsAsVisitDays(visits)) {
    if (v.enteredAt < from || v.enteredAt > to) continue;
    if (guests.get(v.guestId)?.isEmployee) continue;
    if (!guests.has(v.guestId)) continue;
    const day = toDayKey(v.enteredAt);
    const list = byDay.get(day);
    const row = { guestId: v.guestId, time: v.enteredAt };
    if (list) list.push(row);
    else byDay.set(day, [row]);
  }

  const visitCounts = visitDayCounts(
    visits.filter((v) => v.enteredAt >= from && v.enteredAt <= to),
  );

  const tight: { date: string; ids: string[]; spanMs: number }[] = [];
  for (const [date, list] of byDay) {
    list.sort((a, b) => a.time.getTime() - b.time.getTime());
    tight.push(...tightClusters(list).map((cluster) => ({ date, ...cluster })));
  }

  const reach = new Map<string, Set<string>>();
  const touch = (id: string) => {
    let set = reach.get(id);
    if (!set) {
      set = new Set();
      reach.set(id, set);
    }
    return set;
  };
  for (const cluster of tight) {
    if (cluster.ids.length < 2) continue;
    for (const id of cluster.ids) {
      const set = touch(id);
      for (const other of cluster.ids) {
        if (other !== id) set.add(other);
      }
    }
  }

  const merged = new Map<string, { ids: string[]; dates: string[]; spanMs: number }>();
  for (const cluster of tight) {
    if (cluster.ids.length < 3) continue;
    const key = cluster.ids.join("|");
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { ids: cluster.ids, dates: [cluster.date], spanMs: cluster.spanMs });
    } else {
      existing.dates.push(cluster.date);
      existing.spanMs = Math.min(existing.spanMs, cluster.spanMs);
    }
  }

  const companyCounts = new Map<string, number>();
  for (const company of merged.values()) {
    for (const id of company.ids) companyCounts.set(id, (companyCounts.get(id) ?? 0) + 1);
  }

  const memberOf = (id: string): CompanyMember => {
    const g = guests.get(id)!;
    return {
      id,
      refCode: g.refCode,
      name: g.name,
      photoUrl: g.photoUrl,
      visitCount: visitCounts.get(id) ?? 0,
      reach: reach.get(id)?.size ?? 0,
      companies: companyCounts.get(id) ?? 0,
    };
  };

  const companies: ArrivalCompany[] = [];
  for (const company of merged.values()) {
    const members = company.ids.map(memberOf).sort(compareMembers);
    const top = members[0];
    const tied = members.filter((m) => m.reach === top.reach).length > 1;
    companies.push({
      id: company.ids.join("|"),
      dates: [...company.dates].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0)),
      spanSeconds: Math.max(0, Math.round(company.spanMs / 1000)),
      influencerId: tied ? null : top.id,
      members,
    });
  }

  companies.sort((a, b) => {
    const byDate = (b.dates[0] ?? "").localeCompare(a.dates[0] ?? "");
    if (byDate) return byDate;
    const bySize = b.members.length - a.members.length;
    if (bySize) return bySize;
    return (b.members[0]?.reach ?? 0) - (a.members[0]?.reach ?? 0);
  });
  return companies;
}

function compareMembers(a: CompanyMember, b: CompanyMember): number {
  return (
    b.reach - a.reach ||
    b.companies - a.companies ||
    b.visitCount - a.visitCount ||
    a.id.localeCompare(b.id)
  );
}

/** Connected first-arrivals that sit entirely inside one minute. */
function tightClusters(list: DayArrival[]): { ids: string[]; spanMs: number }[] {
  const n = list.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => {
    let cur = x;
    while (parent[cur] !== cur) {
      parent[cur] = parent[parent[cur]];
      cur = parent[cur];
    }
    return cur;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  for (let i = 0; i < n; i++) {
    const t0 = list[i].time.getTime();
    for (let j = i + 1; j < n; j++) {
      if (list[j].time.getTime() - t0 >= COMPANY_SPAN_MS) break;
      union(i, j);
    }
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const bucket = groups.get(root);
    if (bucket) bucket.push(i);
    else groups.set(root, [i]);
  }
  const out: { ids: string[]; spanMs: number }[] = [];
  for (const idxs of groups.values()) {
    if (idxs.length < 2) continue;
    let min = Infinity;
    let max = -Infinity;
    const ids: string[] = [];
    for (const i of idxs) {
      const t = list[i].time.getTime();
      if (t < min) min = t;
      if (t > max) max = t;
      ids.push(list[i].guestId);
    }
    const spanMs = max - min;
    if (spanMs >= COMPANY_SPAN_MS) continue;
    ids.sort();
    out.push({ ids, spanMs });
  }
  return out;
}

export function buildSocial(
  visits: VisitRow[],
  guests: Map<string, GuestRow>,
  windowFromISO: string,
  windowToISO: string,
  prevVisits: VisitRow[],
  locale: Locale = "ru",
  pairOpts: SocialPairOptions = SOCIAL_RETAIL,
): SocialResponse {
  const d = getDict(locale);
  const wdShort = d.profile.weekdayShort;
  const [from, to] = isoToDates(windowFromISO, windowToISO);
  const windowDays = Math.max(1, Math.round((to.getTime() - from.getTime()) / 86400000) + 1);
  const winVisits = visits.filter((v) => v.enteredAt >= from && v.enteredAt <= to);
  const pOverlap = overlapProbability(pairOpts);

  const rawPairs = computePairs(winVisits, guests, windowDays, pairOpts);

  // per-guest visit-day counts in window (for baseline — matches social dedupe)
  const visitCountInWindow = visitDayCounts(winVisits);
  for (const id of [...visitCountInWindow.keys()]) {
    if (guests.get(id)?.isEmployee) visitCountInWindow.delete(id);
  }

  const isHoreca =
    pairOpts.minSharedDates === SOCIAL_HORECA.minSharedDates &&
    pairOpts.coincidenceMinutes === SOCIAL_HORECA.coincidenceMinutes;
  const qualifying: QualifyingPair[] = [];
  for (const p of rawPairs) {
    if (p.dates.length < pairOpts.minSharedDates) continue;
    const nA = visitCountInWindow.get(p.a) ?? 0;
    const nB = visitCountInWindow.get(p.b) ?? 0;
    const expected = (nA * nB) / windowDays * pOverlap;
    const baselineRatio = expected > 0 ? p.dates.length / expected : null;
    // Retail keeps statistical baseline; HoReCa uses the literal first-visit rule only.
    if (!isHoreca && (baselineRatio === null || baselineRatio < 1.0)) continue;
    const medianMinutes = median(p.dates.map((d) => d.diff));
    const wdCounts = new Array(7).fill(0);
    for (const dt of p.dates) wdCounts[toWeekdayInZone(dt.aTime)]++;
    const topWeekdays = wdCounts
      .map((c, idx) => ({ label: wdShort[idx], count: c }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 2)
      .map((x) => x.label);
    const strongFloor = Math.max(pairOpts.minSharedDates + 1, 3);
    const strong = isHoreca
      ? p.dates.length >= strongFloor
      : p.dates.length >= strongFloor && (baselineRatio ?? 0) >= 1.8;
    const cohort = classifyCohort(p.dates);
    qualifying.push({
      ...p,
      sharedDates: p.dates.length,
      medianMinutes,
      topWeekdays,
      strength: strong ? "strong" : "preliminary",
      baselineRatio,
      cohort,
    });
  }

  // new patterns: qualifying now but 0 qualifying dates in previous window
  const prev = previousRange(windowFromISO, windowToISO);
  const [prevFrom, prevTo] = isoToDates(prev.from, prev.to);
  const prevWin = prevVisits.filter((v) => v.enteredAt >= prevFrom && v.enteredAt <= prevTo);
  const hasEnoughHistory = prevWin.length > 0;
  let newPatternCount: number | null = null;
  if (hasEnoughHistory) {
    const prevPairs = computePairs(prevWin, guests, windowDays, pairOpts);
    const prevPairKeys = new Set(prevPairs.filter((p) => p.dates.length >= 1).map((p) => (p.a < p.b ? `${p.a}|${p.b}` : `${p.b}|${p.a}`)));
    newPatternCount = qualifying.filter((p) => !prevPairKeys.has(p.a < p.b ? `${p.a}|${p.b}` : `${p.b}|${p.a}`)).length;
  }

  // nodes: guests that appear in at least one qualifying pair
  const nodeSet = new Set<string>();
  for (const p of qualifying) {
    nodeSet.add(p.a);
    nodeSet.add(p.b);
  }
  const degree = new Map<string, number>();
  for (const p of qualifying) {
    degree.set(p.a, (degree.get(p.a) ?? 0) + 1);
    degree.set(p.b, (degree.get(p.b) ?? 0) + 1);
  }
  const nodes: SocialNode[] = [...nodeSet].map((id) => {
    const g = guests.get(id)!;
    const vc = visitCountInWindow.get(id) ?? 0;
    return {
      id,
      refCode: g.refCode,
      name: g.name,
      photoUrl: g.photoUrl,
      visitCount: vc,
      degree: degree.get(id) ?? 0,
      segment: g.isEmployee ? "employee" : segmentOf(g.firstSeenAt, vc, from, to),
    };
  }).sort((a, b) => b.degree - a.degree || b.visitCount - a.visitCount);

  const edges: SocialEdge[] = qualifying
    .map((p) => ({
      a: p.a,
      b: p.b,
      sharedDates: p.sharedDates,
      medianMinutes: p.medianMinutes,
      topWeekdays: p.topWeekdays,
      strength: p.strength,
      baselineRatio: p.baselineRatio,
      cohort: p.cohort,
    }))
    .sort((a, b) => b.sharedDates - a.sharedDates);

  // connected components (>=3 = group)
  const adj = new Map<string, Set<string>>();
  for (const n of nodes) adj.set(n.id, new Set());
  for (const e of edges) {
    adj.get(e.a)!.add(e.b);
    adj.get(e.b)!.add(e.a);
  }
  const visited = new Set<string>();
  let groupCount = 0;
  for (const n of nodes) {
    if (visited.has(n.id)) continue;
    const stack = [n.id];
    const comp: string[] = [];
    while (stack.length) {
      const cur = stack.pop()!;
      if (visited.has(cur)) continue;
      visited.add(cur);
      comp.push(cur);
      for (const nb of adj.get(cur) ?? []) if (!visited.has(nb)) stack.push(nb);
    }
    if (comp.length >= 3) groupCount++;
  }
  const hasGroups = groupCount > 0;

  // matrix over nodeIds (sorted by degree already)
  const matrix: MatrixCell[] = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const e = edges.find((x) => (x.a === nodes[i].id && x.b === nodes[j].id) || (x.a === nodes[j].id && x.b === nodes[i].id));
      if (e) matrix.push({ a: nodes[i].id, b: nodes[j].id, sharedDates: e.sharedDates, strength: e.strength });
    }
  }

  const strongPairCount = edges.filter((e) => e.strength === "strong").length;

  const methodNote =
    pairOpts.minSharedDates === SOCIAL_HORECA.minSharedDates &&
    pairOpts.coincidenceMinutes === SOCIAL_HORECA.coincidenceMinutes
      ? d.social.methodNoteHoreca
      : d.social.methodNote;

  const companies = buildArrivalCompanies(winVisits, guests, from, to);

  return {
    range: { from: windowFromISO, to: windowToISO },
    guestCount: visitCountInWindow.size,
    pairCount: edges.length,
    strongPairCount,
    preliminaryPairCount: edges.length - strongPairCount,
    newPatternCount,
    hasGroups,
    groupCount: hasGroups ? groupCount : null,
    companies,
    companyCount: companies.length,
    nodes,
    edges,
    matrix,
    nodeIds: nodes.map((n) => n.id),
    cohorts: buildCohortSummary(edges, locale),
    methodNote,
    hasEnoughHistory,
  };
}

/** Build a summary of behavioral cohorts from qualifying edges. */
function buildCohortSummary(edges: SocialEdge[], locale: Locale): CohortSummary[] {
  const d = getDict(locale);
  const meta: Record<CohortType, { label: string; signal: string; caveat: string }> = {
    colleagues: {
      label: d.social.cohorts.colleagues,
      signal: d.social.cohorts.colleaguesSignal,
      caveat: d.social.cohorts.colleaguesCaveat,
    },
    friends: {
      label: d.social.cohorts.friends,
      signal: d.social.cohorts.friendsSignal,
      caveat: d.social.cohorts.friendsCaveat,
    },
    family: {
      label: d.social.cohorts.family,
      signal: d.social.cohorts.familySignal,
      caveat: d.social.cohorts.familyCaveat,
    },
    unclassified: {
      label: d.social.cohorts.unclassified,
      signal: d.social.cohorts.unclassifiedSignal,
      caveat: d.social.cohorts.unclassifiedCaveat,
    },
  };
  const counts = new Map<CohortType, number>([
    ["colleagues", 0],
    ["friends", 0],
    ["family", 0],
    ["unclassified", 0],
  ]);
  for (const e of edges) {
    counts.set(e.cohort, (counts.get(e.cohort) ?? 0) + 1);
  }
  const order: CohortType[] = ["colleagues", "friends", "family", "unclassified"];
  return order
    .map((t) => ({
      type: t,
      label: meta[t].label,
      count: counts.get(t) ?? 0,
      signal: meta[t].signal,
      caveat: meta[t].caveat,
    }))
    .filter((c) => c.count > 0 || c.type !== "unclassified");
}

export function buildPairInsight(
  a: GuestRow,
  b: GuestRow,
  aAll: VisitRow[],
  bAll: VisitRow[],
  aWin: VisitRow[],
  bWin: VisitRow[],
  windowFromISO: string,
  windowToISO: string,
  venueName: string,
  locale: Locale = "ru",
  pairOpts: SocialPairOptions = SOCIAL_RETAIL,
): SocialPairInsight | null {
  const d = getDict(locale);
  const wdShort = d.profile.weekdayShort;
  const [from, to] = isoToDates(windowFromISO, windowToISO);
  const windowDays = Math.max(1, Math.round((to.getTime() - from.getTime()) / 86400000) + 1);
  // Pair insight: same first-visit-of-day binding as the Social graph.
  const aDays = dedupePerDay(aWin).get(a.id) ?? new Map();
  const bDays = dedupePerDay(bWin).get(b.id) ?? new Map();
  const roundDiff = (diff: number) =>
    pairOpts.coincidenceMinutes <= 1 ? Math.round(diff * 10) / 10 : Math.round(diff);
  const matches: { date: string; aTime: Date; bTime: Date; diff: number }[] = [];
  for (const [dayKey, aTime] of aDays) {
    const bTime = bDays.get(dayKey);
    if (!bTime) continue;
    const diff = Math.abs(aTime.getTime() - bTime.getTime()) / 60000;
    if (withinCoincidence(diff, pairOpts)) {
      matches.push({ date: dayKey, aTime, bTime, diff: roundDiff(diff) });
    }
  }
  if (matches.length < pairOpts.minSharedDates) return null;
  matches.sort((x, y) => (x.date < y.date ? 1 : -1));
  const sharedDates = matches.length;
  const medianMinutes = median(matches.map((m) => m.diff));
  const wdCounts = new Array(7).fill(0);
  for (const m of matches) wdCounts[toWeekdayInZone(m.aTime)]++;
  const topWeekdays = wdCounts
    .map((c, idx) => ({ label: wdShort[idx], count: c }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 2)
    .map((x) => x.label);

  const nA = aDays.size;
  const nB = bDays.size;
  const expected = (nA * nB) / windowDays * overlapProbability(pairOpts);
  const baselineRatio = expected > 0 ? sharedDates / expected : null;
  const isHoreca =
    pairOpts.minSharedDates === SOCIAL_HORECA.minSharedDates &&
    pairOpts.coincidenceMinutes === SOCIAL_HORECA.coincidenceMinutes;
  const strongFloor = Math.max(pairOpts.minSharedDates + 1, 3);
  const strong = isHoreca
    ? sharedDates >= strongFloor
    : sharedDates >= strongFloor && (baselineRatio ?? 0) >= 1.8;
  const strength: EdgeStrength = strong ? "strong" : "preliminary";
  const cohort = classifyCohort(matches.map((m) => ({ aTime: m.aTime })));
  const cohortReason = buildCohortReason(matches.map((m) => ({ aTime: m.aTime, date: m.date })), locale);

  const datesWord = locale === "ru"
    ? pluralRu(sharedDates, d.social.pairInsight.datesWord.one, d.social.pairInsight.datesWord.few, d.social.pairInsight.datesWord.many)
    : pluralEn(sharedDates, d.social.pairInsight.datesWord.one, d.social.pairInsight.datesWord.few);
  const explanation = d.social.pairInsight.explanation
    .replace("{days}", String(windowDays))
    .replace("{n}", String(sharedDates))
    .replace("{dates}", datesWord)
    .replace("{median}", String(medianMinutes));

  const caveat = d.social.pairInsight.caveat;

  const nodeExtra = (g: GuestRow, all: VisitRow[], win: VisitRow[]) => {
    const sorted = [...all].sort((x, y) => y.enteredAt.getTime() - x.enteredAt.getTime());
    const dayCredits = visitDayCounts(win).get(g.id) ?? 0;
    const lifetimeDays = visitDayCounts(all).get(g.id) ?? 0;
    return {
      id: g.id,
      refCode: g.refCode,
      name: g.name,
      photoUrl: g.photoUrl,
      visitCount: dayCredits,
      degree: 0,
      firstSeenAt: g.firstSeenAt.toISOString(),
      lastVisit: sorted[0]?.enteredAt.toISOString() ?? null,
      totalVisitCount: lifetimeDays,
    };
  };

  return {
    a: nodeExtra(a, aAll, aWin),
    b: nodeExtra(b, bAll, bWin),
    sharedDates,
    medianMinutes,
    topWeekdays,
    matchingDates: matches.slice(0, 12).map((m) => ({
      date: m.date,
      aTime: m.aTime.toISOString(),
      bTime: m.bTime.toISOString(),
      diffMinutes: m.diff,
    })),
    strength,
    baselineRatio,
    cohort,
    cohortReason,
    explanation,
    caveat,
  };
}

/**
 * Build a short human-readable reason explaining why a pair was classified
 * into its behavioral cohort. Describes the actual time/weekday distribution.
 */
function buildCohortReason(dates: { aTime: Date; date: string }[], locale: Locale): string {
  const d = getDict(locale);
  if (dates.length === 0) {
    return locale === "ru" ? "Недостаточно данных для классификации." : "Not enough data to classify.";
  }
  let weekdayLunch = 0;
  let evening = 0;
  let weekendDay = 0;
  let other = 0;
  for (const dt of dates) {
    const t = dt.aTime;
    const day = t.getDay();
    const hour = t.getHours();
    const isWeekend = day === 0 || day === 6;
    if (!isWeekend && hour >= 12 && hour < 15) weekdayLunch++;
    else if (hour >= 18 && hour <= 23) evening++;
    else if (isWeekend && hour >= 11 && hour < 17) weekendDay++;
    else other++;
  }
  const n = dates.length;
  const lunchLabel = locale === "ru" ? "в будние обеденные часы" : "on weekday lunch hours";
  const eveningLabel = locale === "ru" ? "в вечернее время" : "in the evening";
  const weekendLabel = locale === "ru" ? "в выходные днём" : "on weekends during the day";
  const otherLabel = locale === "ru" ? "в другое время" : "at other times";
  const ofWord = locale === "ru" ? "из" : "of";

  const parts: string[] = [];
  if (weekdayLunch > 0) parts.push(`${weekdayLunch} ${ofWord} ${n} ${lunchLabel}`);
  if (evening > 0) parts.push(`${evening} ${ofWord} ${n} ${eveningLabel}`);
  if (weekendDay > 0) parts.push(`${weekendDay} ${ofWord} ${n} ${weekendLabel}`);
  if (other > 0) parts.push(`${other} ${ofWord} ${n} ${otherLabel}`);
  if (!parts.length) {
    return locale === "ru" ? "Распределение совпадений неоднородно." : "Overlap distribution is heterogeneous.";
  }
  return d.social.pairInsight.cohortReason.replace("{parts}", parts.join(", "));
}

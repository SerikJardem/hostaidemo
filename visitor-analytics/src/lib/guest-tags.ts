import {
  SOCIAL_RETAIL,
  computePairs,
  segmentOf,
  withinCoincidence,
  type GuestRow,
  type SocialPairOptions,
  type VisitRow,
} from "./analytics";
import type { GuestListFilter, GuestTagId } from "./types";

const LAPSED_DAYS = 14;
/** Guest-list pair tag floor (retail Social graph still requires 3). */
const PAIR_MIN_SHARED = 2;
const COMPANY_MIN_DEGREE = 2;

type TimeBucket = "daytime" | "evening" | "night";

function hourBucket(hour: number): TimeBucket {
  if (hour >= 22 || hour < 6) return "night";
  if (hour >= 17) return "evening";
  return "daytime";
}

function dominantTime(visits: VisitRow[]): TimeBucket | null {
  if (visits.length === 0) return null;
  const counts: Record<TimeBucket, number> = { daytime: 0, evening: 0, night: 0 };
  for (const v of visits) counts[hourBucket(v.enteredAt.getHours())]++;
  const total = visits.length;
  const order: TimeBucket[] = ["daytime", "evening", "night"];
  let best: TimeBucket | null = null;
  let bestN = 0;
  for (const k of order) {
    if (counts[k] > bestN) {
      best = k;
      bestN = counts[k];
    }
  }
  if (!best || bestN / total < 0.5) return null;
  return best;
}

function classifyCohortLight(
  dates: { aTime: Date }[],
): "colleagues" | "friends" | "family" | "unclassified" {
  if (dates.length === 0) return "unclassified";
  let weekdayLunch = 0;
  let evening = 0;
  let weekendDay = 0;
  for (const d of dates) {
    const t = d.aTime;
    const day = t.getDay();
    const hour = t.getHours();
    const isWeekend = day === 0 || day === 6;
    if (!isWeekend && hour >= 12 && hour < 15) weekdayLunch++;
    else if (hour >= 18 && hour <= 23) evening++;
    else if (isWeekend && hour >= 11 && hour < 17) weekendDay++;
  }
  const n = dates.length;
  if (weekdayLunch / n >= 0.55) return "colleagues";
  if (evening / n >= 0.55) return "friends";
  if (weekendDay / n >= 0.55) return "family";
  return "unclassified";
}

export interface GuestSocialFlags {
  pair: boolean;
  family: boolean;
  company: boolean;
  colleagues: boolean;
}

export interface GuestTagContext {
  guest: GuestRow;
  visitCount: number;
  lastVisit: Date | null;
  windowVisits: VisitRow[];
  windowFrom: Date;
  windowTo: Date;
  social: GuestSocialFlags;
}

/** Build per-guest social flags; retail tags stay lighter than Social (≥2 vs ≥3). */
export function buildGuestSocialIndex(
  visits: VisitRow[],
  guests: Map<string, GuestRow>,
  windowFrom: Date,
  windowTo: Date,
  pairOpts: SocialPairOptions = SOCIAL_RETAIL,
): Map<string, GuestSocialFlags> {
  const windowDays = Math.max(
    1,
    Math.round((windowTo.getTime() - windowFrom.getTime()) / 86400000) + 1,
  );
  const pairs = computePairs(visits, guests, windowDays, pairOpts);
  const minShared = Math.min(PAIR_MIN_SHARED, pairOpts.minSharedDates);
  const out = new Map<string, GuestSocialFlags>();
  const ensure = (id: string) => {
    let s = out.get(id);
    if (!s) {
      s = { pair: false, family: false, company: false, colleagues: false };
      out.set(id, s);
    }
    return s;
  };
  const degree = new Map<string, number>();
  for (const p of pairs) {
    if (p.dates.length < minShared) continue;
    const valid = p.dates.filter((d) => withinCoincidence(d.diff, pairOpts));
    if (valid.length < minShared) continue;
    const cohort = classifyCohortLight(valid);
    for (const id of [p.a, p.b]) {
      const s = ensure(id);
      s.pair = true;
      if (cohort === "family") s.family = true;
      if (cohort === "colleagues") s.colleagues = true;
      degree.set(id, (degree.get(id) ?? 0) + 1);
    }
  }
  for (const [id, deg] of degree) {
    if (deg >= COMPANY_MIN_DEGREE) ensure(id).company = true;
  }
  return out;
}

export function computeGuestTags(ctx: GuestTagContext): GuestTagId[] {
  const tags: GuestTagId[] = [];
  const { guest, visitCount, lastVisit, windowVisits, windowTo, social } = ctx;

  if (guest.isEmployee) {
    tags.push("employee");
    return tags;
  }

  if (guest.etalonCount <= 0) tags.push("no_etalon");

  // Same period visit-day buckets as overview / Sankey (Разовые · Повторные · Частые).
  const seg = segmentOf(guest.firstSeenAt, visitCount, ctx.windowFrom, windowTo);
  if (seg === "new") tags.push("new");
  else if (seg === "frequent") tags.push("frequent");
  else tags.push("returning");

  const tod = dominantTime(windowVisits);
  if (tod === "daytime") tags.push("daytime");
  if (tod === "evening") tags.push("evening");
  if (tod === "night") tags.push("night");

  if (social.family) tags.push("family");
  else if (social.colleagues) tags.push("colleagues");
  else if (social.company) tags.push("company");
  else if (social.pair) tags.push("pair");

  if (lastVisit) {
    const lagDays = Math.floor((windowTo.getTime() - lastVisit.getTime()) / 86400000);
    if (lagDays >= LAPSED_DAYS && (seg === "returning" || seg === "frequent")) {
      tags.push("lapsed");
      tags.push("downscale");
    }
  }

  if (seg === "frequent" && (tod === "evening" || tod === "night") && !tags.includes("lapsed")) {
    tags.push("upscale");
  }

  return tags;
}

export function guestMatchesFilter(
  tags: GuestTagId[],
  filter: GuestListFilter,
  gender: string | null,
): boolean {
  if (filter === "all") return true;
  if (filter === "male") return gender === "male";
  if (filter === "female") return gender === "female";
  return tags.includes(filter as GuestTagId);
}

/** Short emoji/glyph for compact list chips. */
export const GUEST_TAG_EMOJI: Record<GuestTagId, string> = {
  employee: "💼",
  new: "✨",
  returning: "↺",
  frequent: "★",
  daytime: "☀️",
  evening: "🌆",
  night: "🌙",
  pair: "👥",
  family: "👨‍👩‍👧",
  company: "🧑‍🤝‍🧑",
  colleagues: "☕",
  lapsed: "⌛",
  no_etalon: "⚠",
  upscale: "↑",
  downscale: "↓",
};

export const GUEST_LIST_FILTERS: GuestListFilter[] = [
  "all",
  "new",
  "returning",
  "frequent",
  "employee",
  "daytime",
  "evening",
  "night",
  "pair",
  "family",
  "company",
  "lapsed",
  "no_etalon",
  "male",
  "female",
];

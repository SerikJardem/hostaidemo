// Shared TypeScript interfaces for the Host AI Guest Analytics Workspace.
// These mirror the API response shapes exactly.

export type DateRangePreset = "7d" | "30d" | "90d" | "custom";

export type WorkspacePage = "overview" | "guests" | "social" | "now";

export type FloorSection = "arrivals" | "team" | "alike" | "find";

export type FloorOutcome = "known" | "new" | "team" | "familiar" | "unclear" | "seen";

export interface FloorPerson {
  user_id: string;
  short_key: string;
  display_name: string;
  role: "visitor" | "employee";
  has_face: boolean;
}

export interface FloorEvent {
  event_id: string;
  ts: number | null;
  outcome: FloorOutcome;
  display_name: string;
  short_key: string;
  user_id: string;
  role: "visitor" | "employee";
  place: string;
  has_image: boolean;
}

export interface FloorPair {
  pair_id: string;
  user_a: FloorPerson;
  user_b: FloorPerson;
}

export interface FloorResponse {
  venue_id: string;
  events: FloorEvent[];
  staff: FloorPerson[];
  pairs: { total: number; offset: number; limit: number; items: FloorPair[] };
}

export type SocialView = "groups" | "graph" | "matrix";

export type Locale = "ru" | "en";

export type ProductLine = "retail" | "horeca";

export interface Venue {
  id: string;
  name: string;
  address: string | null;
  timezone: string;
  /** Live vision tenants only; demo seed venues omit this. */
  productLine?: ProductLine;
}

export interface DateRange {
  from: string; // ISO date (yyyy-MM-dd), start of day
  to: string; // ISO date (yyyy-MM-dd), end of day
  preset: DateRangePreset;
}

/** Resolved, absolute date window sent to the API. */
export interface ApiDateWindow {
  from: string; // ISO yyyy-MM-dd
  to: string; // ISO yyyy-MM-dd
}

/* ----------------------------- Overview ----------------------------- */

export interface MetricDelta {
  current: number;
  previous: number | null;
  /** Absolute change vs previous equivalent period. null when not calculable. */
  delta: number | null;
  /** Signed percentage change, rounded. null when previous is 0/null. */
  deltaPct: number | null;
}

export interface NewReturningSplit {
  newGuests: number;
  returningGuests: number;
  total: number;
  newShare: number; // 0..1
  returningShare: number; // 0..1
}

export interface FrequencyBucket {
  bucket: "1" | "2-3" | "4+";
  label: string;
  count: number;
}

export interface TrendPoint {
  date: string; // ISO date
  current: number;
  previous: number | null;
}

/** Aggregated visitor path for Sankey: segment → time of day → loyalty. */
export interface VisitorFlowNode {
  id: string;
  label: string;
  /** 0 = segment, 1 = time, 2 = loyalty */
  column: 0 | 1 | 2;
}

export interface VisitorFlowLink {
  source: string;
  target: string;
  value: number;
}

export interface VisitorFlowSankey {
  nodes: VisitorFlowNode[];
  links: VisitorFlowLink[];
  totalVisitors: number;
}

export interface ChurnRisk {
  /** Share of guests with a known cadence who are overdue (0..100). */
  pct: number;
  atRisk: number;
  withCadence: number;
  /** Median cadence days among guests with cadence. */
  medianCadenceDays: number | null;
}

/** One guest whose own visit rhythm is overdue. Same rule as `ChurnRisk`. */
export interface ChurnRiskGuest {
  id: string;
  refCode: string;
  /** Custom name when the venue set one; otherwise the same as the key. */
  name: string;
  hasCustomName: boolean;
  photoUrl: string | null;
  /** Median gap between visit-days, in days. */
  cadenceDays: number;
  /** Whole days since the last visit-day, measured to the end of the selected window. */
  daysSince: number;
  lastVisit: string;
  visitDays: number;
}

/** Primary condition for the day. Used for the icon above the date. */
export type WeatherKind = "clear" | "cloud" | "fog" | "rain" | "snow" | "storm" | "mixed";

/** One calendar day of outside context for the traffic chart. Not a visit metric. */
export interface TrafficWeatherDay {
  date: string;
  tempC: number | null;
  precipMm: number | null;
  /** Short weather word, already localized. */
  summary: string;
  kind: WeatherKind | null;
  wet: boolean;
}

export interface OverviewResponse {
  range: ApiDateWindow;
  uniqueGuests: MetricDelta;
  totalVisits: MetricDelta;
  newVsReturning: NewReturningSplit;
  /** new/returning for the previous equivalent period, for context. */
  newVsReturningPrev: { newGuests: number; returningGuests: number } | null;
  frequency: FrequencyBucket[];
  trend: TrendPoint[];
  trendGranularity: "hour" | "day" | "week";
  /** True when there is not enough historical data for period-over-period. */
  hasComparison: boolean;
  /** CV-derived gender distribution of visitors in the period. */
  demographics: Demographics;
  /** True when CV-derived demographics cover at least some visitors. */
  hasDemographics: boolean;
  /** Sankey: segment → time of day → loyalty for visitors in the period. */
  visitorFlow: VisitorFlowSankey;
  /** % of regular guests who broke their visit cadence (overdue > 1.5× cadence). */
  churnRisk: ChurnRisk;
  /** Live mode: venue exists in vision but has no visits yet / unmapped. */
  emptyReason?: "unmapped" | "no_visits" | null;
}

export interface Demographics {
  gender: { male: number; female: number; unknown: number; total: number };
  /** Age-range buckets, ordered. Stacked by gender within each range. */
  ageGroups: { range: string; male: number; female: number; unknown: number; total: number }[];
  /** Share of visitors with known gender (0..1). Independent of age. */
  coverage: number;
  /** Share of visitors with a known age range (0..1). Independent of gender. */
  ageCoverage: number;
}

/* ------------------------------ Guests ------------------------------ */

export type GuestSort = "visits_desc" | "visits_asc" | "last_visit_desc" | "last_visit_asc";

/** Compact list tags for CIS HoReCa + retail offline visit analytics. */
export type GuestTagId =
  | "employee"
  | "new"
  | "returning"
  | "frequent"
  | "daytime"
  | "evening"
  | "night"
  | "pair"
  | "family"
  | "company"
  | "colleagues"
  | "lapsed"
  | "no_etalon"
  | "upscale"
  | "downscale";

export type GuestListFilter = "all" | GuestTagId | "male" | "female";

export interface GuestListRow {
  id: string;
  refCode: string;
  /** Primary label: custom name if present, else short id. */
  name: string;
  hasCustomName: boolean;
  photoUrl: string | null;
  comment: string;
  visitCount: number;
  lastVisit: string | null; // ISO datetime
  createdAt: string; // ISO datetime
  etalonCount: number;
  isEmployee: boolean;
  isNew: boolean;
  /** Aggregated across visit detections when available; else guest profile. */
  gender: string | null;
  ageRange: string | null;
  tags: GuestTagId[];
}

export interface GuestsResponse {
  rows: GuestListRow[];
  total: number;
  page: number;
  pageSize: number;
  range: ApiDateWindow;
  filter: GuestListFilter;
  counts: Partial<Record<GuestListFilter, number>>;
}

/** Lightweight per-guest record for the entity-resolution bubble map. */
export interface GuestMapPoint {
  id: string;
  refCode: string;
  name: string;
  photoUrl: string | null;
  visitCount: number; // within period
  totalVisitCount: number;
  lastVisit: string | null; // ISO datetime
  firstSeenAt: string;
  isNew: boolean;
  segment: Exclude<GuestSegment, "employee">;
}

export interface GuestVisitTimelineItem {
  id: string;
  enteredAt: string;
}

export interface GuestInsight {
  text: string;
  tone: "neutral" | "positive" | "info";
}

export interface GuestProfile {
  id: string;
  refCode: string;
  name: string;
  photoUrl: string | null;
  venueName: string;
  isEmployee: boolean;
  employeeSetBy: string | null;
  employeeSetAt: string | null;
  firstSeenAt: string;
  lastVisit: string | null;
  visitCount: number; // within selected period
  totalVisitCount: number; // all time
  isNew: boolean;
  timeline: GuestVisitTimelineItem[];
  topWeekdays: { label: string; count: number }[];
  topHours: { label: string; count: number }[];
  insights: GuestInsight[];
}

/* ------------------------------ Social ------------------------------ */

export type EdgeStrength = "strong" | "preliminary";

/** Entity-resolution segment used for color coding across graphs. */
export type GuestSegment = "new" | "returning" | "frequent" | "employee";

/** Time-of-day cohort derived from a visitor's typical arrival hour. */
export type TimeCohort = "daytime" | "evening" | "mixed";

/** Loyalty status comparing current period vs the previous equivalent period. */
export type LoyaltyStatus = "returning" | "newcomer" | "regular";

/** Ranked visitor with insight badges for the Top Visitors panel. */
export interface TopVisitor {
  id: string;
  refCode: string;
  /** Custom name when the venue set one; otherwise the same as the key. */
  name: string;
  hasCustomName: boolean;
  photoUrl: string | null;
  visitCount: number;
  totalVisitCount: number;
  lastVisit: string | null;
  firstSeenAt: string;
  isNew: boolean;
  segment: GuestSegment;
  timeCohort: TimeCohort;
  loyaltyStatus: LoyaltyStatus;
  typicalHour: number;
  distinctDays: number;
  gender: string | null;
  ageRange: string | null;
}

export interface SocialNode {
  id: string;
  refCode: string;
  name: string;
  photoUrl: string | null;
  visitCount: number;
  degree: number;
  segment: GuestSegment;
}

export interface SocialEdge {
  a: string;
  b: string;
  sharedDates: number;
  medianMinutes: number;
  topWeekdays: string[];
  strength: EdgeStrength;
  /** Observed recurrence vs a traffic/frequency baseline (ratio). >=1 means above baseline. */
  baselineRatio: number | null;
  /** Behavioral cohort inferred from arrival-time patterns. */
  cohort: CohortType;
}

/**
 * Behavioral cohort inferred from recurring arrival-time patterns.
 * These are hypotheses, not confirmed relationships.
 */
export type CohortType = "colleagues" | "friends" | "family" | "unclassified";

export interface CohortSummary {
  type: CohortType;
  label: string;
  count: number;
  /** Short explanation of the signal used. */
  signal: string;
  /** Honest caveat. */
  caveat: string;
}

export interface SocialPairInsight {
  a: SocialNode & { firstSeenAt: string; lastVisit: string | null; totalVisitCount: number };
  b: SocialNode & { firstSeenAt: string; lastVisit: string | null; totalVisitCount: number };
  sharedDates: number;
  medianMinutes: number;
  topWeekdays: string[];
  matchingDates: { date: string; aTime: string; bTime: string; diffMinutes: number }[];
  strength: EdgeStrength;
  baselineRatio: number | null;
  cohort: CohortType;
  cohortReason: string;
  explanation: string;
  /** Honest caveat shown verbatim. */
  caveat: string;
}

export interface MatrixCell {
  a: string;
  b: string;
  sharedDates: number;
  strength: EdgeStrength;
}

/** One person inside an arrival company. `reach` is how many distinct other guests they have arrived with. */
export interface CompanyMember {
  id: string;
  refCode: string;
  name: string;
  photoUrl: string | null;
  visitCount: number;
  /** Distinct other visitors this person arrived with, including pairs. */
  reach: number;
  /** Companies of 3+ this person appears in. */
  companies: number;
}

/**
 * Guests whose first arrivals of one count day all fall inside one minute.
 * The same set on later count days is one company with several dates.
 */
export interface ArrivalCompany {
  id: string;
  /** Count days, newest first. */
  dates: string[];
  /** Seconds between the earliest and latest first arrival on the tightest night. */
  spanSeconds: number;
  /** Member with the greatest reach. Empty when everyone in the company ties. */
  influencerId: string | null;
  /** Sorted by reach, then companies, then visits. */
  members: CompanyMember[];
}

export interface SocialResponse {
  range: ApiDateWindow;
  guestCount: number;
  pairCount: number;
  strongPairCount: number;
  preliminaryPairCount: number;
  newPatternCount: number | null;
  hasGroups: boolean;
  groupCount: number | null;
  /** Arrival companies of 3+ (one-minute first arrivals). Separate from recurring pairs. */
  companies: ArrivalCompany[];
  companyCount: number;
  nodes: SocialNode[];
  edges: SocialEdge[];
  matrix: MatrixCell[];
  nodeIds: string[];
  /** Behavioral cohorts inferred from arrival-time patterns. */
  cohorts: CohortSummary[];
  /** Honest note about what the data does and does not establish. */
  methodNote: string;
  hasEnoughHistory: boolean;
}

export interface ApiError {
  error: string;
  detail?: string;
}

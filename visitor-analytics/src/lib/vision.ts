import { DASHBOARD_API_KEY, VISION_BASE_URL } from "./config";

export interface VisionVenue {
  venue_id: string;
  name: string;
  active?: boolean;
  product_line?: string;
}

export interface VisionGuest {
  user_id: string;
  display_name: string;
  comment: string;
  role: string;
  short_key: string;
  first_seen: number | null;
  /** Profile enrollment time (unix sec); preferred for new-visitor age. */
  created_at?: number | null;
  last_seen: number | null;
  visit_count: number;
  has_face: boolean;
  /** CV-derived: "male" | "female" | "" */
  gender?: string | null;
  /** CV-derived buckets: "18-25" | "26-35" | "36-45" | "46-55" | "56+" */
  age_range?: string | null;
}

export interface VisionVisit {
  visit_id: string;
  user_id: string;
  seen_at: number;
  /** Optional per-visit CV fields when export includes them. */
  gender?: string | null;
  age_range?: string | null;
}

export interface VisionExport {
  ok: boolean;
  venue: VisionVenue;
  guests: VisionGuest[];
  visits: VisionVisit[];
  unique_visitors: number;
  visit_count: number;
}

function headers(): HeadersInit {
  const h: Record<string, string> = { Accept: "application/json" };
  if (DASHBOARD_API_KEY) h["X-Dashboard-Key"] = DASHBOARD_API_KEY;
  return h;
}

export function visionConfigured(): boolean {
  return Boolean(VISION_BASE_URL);
}

/**
 * Shared live export window.
 * 90d lookback covers the longest owner date preset; ×2 covers “previous equal window”
 * for MoM deltas on a 90d range. Hour-bucketed so warm-on-login and API routes share a key.
 */
export const ANALYTICS_LOOKBACK_DAYS = 90;
export const ANALYTICS_EXPORT_DAYS = ANALYTICS_LOOKBACK_DAYS * 2;
export const EXPORT_TTL_MS = 5 * 60_000;
const VENUE_TTL_MS = 10 * 60_000;

/** Unix-sec `since` for Vision export — hour-bucketed for cache reuse. */
export function analyticsExportSinceUnix(nowMs = Date.now()): number {
  const raw = Math.floor(nowMs / 1000) - ANALYTICS_EXPORT_DAYS * 86_400;
  return raw - (raw % 3600);
}
type CacheEntry<T> = { at: number; value: T };
const exportCache = new Map<string, CacheEntry<VisionExport | null>>();
const venueCache = new Map<string, CacheEntry<VisionVenue | null>>();
const exportInflight = new Map<string, Promise<VisionExport | null>>();
const venueInflight = new Map<string, Promise<VisionVenue | null>>();

function getCached<T>(
  values: Map<string, CacheEntry<T>>,
  inflight: Map<string, Promise<T>>,
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  const now = Date.now();
  const hit = values.get(key);
  if (hit && now - hit.at < ttlMs) return Promise.resolve(hit.value);
  const pending = inflight.get(key);
  if (pending) return pending;
  const next = loader()
    .then((value) => {
      values.set(key, { at: Date.now(), value });
      inflight.delete(key);
      return value;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });
  inflight.set(key, next);
  return next;
}

export async function fetchVisionExport(
  venueId: string,
  since?: number,
): Promise<VisionExport | null> {
  if (!VISION_BASE_URL) return null;
  const cacheKey = `${venueId}|${since ?? ""}`;
  return getCached(exportCache, exportInflight, cacheKey, EXPORT_TTL_MS, async () => {
    const q = new URLSearchParams({ venue_id: venueId });
    if (since != null) q.set("since", String(since));
    const res = await fetch(`${VISION_BASE_URL}/v1/analytics/export?${q}`, {
      headers: headers(),
      cache: "no-store",
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`vision export failed (${res.status})`);
    }
    return (await res.json()) as VisionExport;
  });
}

export async function fetchVisionVenue(venueId: string): Promise<VisionVenue | null> {
  if (!VISION_BASE_URL) return null;
  return getCached(venueCache, venueInflight, venueId, VENUE_TTL_MS, async () => {
    const res = await fetch(`${VISION_BASE_URL}/v1/venues/${encodeURIComponent(venueId)}`, {
      headers: headers(),
      cache: "no-store",
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`vision venue failed (${res.status})`);
    const body = (await res.json()) as { venue?: VisionVenue; ok?: boolean } & VisionVenue;
    if (body.venue) return body.venue;
    if (body.venue_id) {
      return {
        venue_id: body.venue_id,
        name: body.name || body.venue_id,
        active: body.active,
        product_line: body.product_line,
      };
    }
    return null;
  });
}

export function visionFaceUrl(venueId: string, userId: string): string {
  const q = new URLSearchParams({ venue_id: venueId });
  return `${VISION_BASE_URL}/v1/users/${encodeURIComponent(userId)}/face.jpg?${q}`;
}

export interface VisionFloor {
  ok?: boolean;
  venue_id: string;
  events: Array<{
    event_id: string;
    ts: number | null;
    outcome: string;
    display_name: string;
    short_key: string;
    user_id: string;
    role: string;
    place: string;
    has_image: boolean;
  }>;
  staff: Array<{
    user_id: string;
    short_key: string;
    display_name: string;
    role: string;
    has_face: boolean;
  }>;
  pairs: {
    total: number;
    offset: number;
    limit: number;
    items: Array<{
      pair_id: string;
      user_a: VisionFloor["staff"][number];
      user_b: VisionFloor["staff"][number];
    }>;
  };
}

export async function fetchVisionFloor(
  venueId: string,
  page?: { limit?: number; offset?: number },
): Promise<VisionFloor | null> {
  if (!VISION_BASE_URL) return null;
  const query = new URLSearchParams();
  if (page?.limit) query.set("limit", String(page.limit));
  if (page?.offset) query.set("offset", String(page.offset));
  const qs = query.toString();
  const suffix = qs ? `?${qs}` : "";
  const res = await fetch(
    `${VISION_BASE_URL}/v1/analytics/venues/${encodeURIComponent(venueId)}/floor${suffix}`,
    { headers: headers(), cache: "no-store" },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`vision floor failed (${res.status})`);
  return (await res.json()) as VisionFloor;
}

export async function fetchVisionFloorEvent(
  venueId: string,
  eventId: string,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!VISION_BASE_URL) return null;
  const res = await fetch(
    `${VISION_BASE_URL}/v1/analytics/venues/${encodeURIComponent(venueId)}/events/${encodeURIComponent(eventId)}.jpg`,
    { headers: headers(), cache: "no-store" },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`vision floor image failed (${res.status})`);
  const ab = await res.arrayBuffer();
  return { bytes: Buffer.from(ab), contentType: res.headers.get("content-type") || "image/jpeg" };
}

export async function fetchVisionLookup(
  venueId: string,
  q: string,
): Promise<{ person: VisionFloor["staff"][number] } | null> {
  if (!VISION_BASE_URL) return null;
  const query = new URLSearchParams({ q });
  const res = await fetch(
    `${VISION_BASE_URL}/v1/analytics/venues/${encodeURIComponent(venueId)}/lookup?${query}`,
    { headers: headers(), cache: "no-store" },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`vision lookup failed (${res.status})`);
  const body = (await res.json()) as { person: VisionFloor["staff"][number] };
  return { person: body.person };
}

export async function resolveVisionPair(
  venueId: string,
  pairId: string,
  same: boolean,
  actor: string,
): Promise<void> {
  if (!VISION_BASE_URL) throw new Error("vision is not configured");
  const res = await fetch(
    `${VISION_BASE_URL}/v1/analytics/venues/${encodeURIComponent(venueId)}/review-pairs/${encodeURIComponent(pairId)}/resolve`,
    {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", ...(DASHBOARD_API_KEY ? { "X-Dashboard-Key": DASHBOARD_API_KEY } : {}) },
      body: JSON.stringify({ same, actor }),
      cache: "no-store",
    },
  );
  if (!res.ok) throw new Error(`vision resolve failed (${res.status})`);
}

export async function deleteVisionPairSide(
  venueId: string,
  pairId: string,
  side: "a" | "b",
  actor: string,
): Promise<void> {
  if (!VISION_BASE_URL) throw new Error("vision is not configured");
  const res = await fetch(
    `${VISION_BASE_URL}/v1/analytics/venues/${encodeURIComponent(venueId)}/review-pairs/${encodeURIComponent(pairId)}/delete`,
    {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", ...(DASHBOARD_API_KEY ? { "X-Dashboard-Key": DASHBOARD_API_KEY } : {}) },
      body: JSON.stringify({ side, actor }),
      cache: "no-store",
    },
  );
  if (!res.ok) throw new Error(`vision delete failed (${res.status})`);
}

export async function fetchVisionFace(
  venueId: string,
  userId: string,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!VISION_BASE_URL) return null;
  const res = await fetch(visionFaceUrl(venueId, userId), {
    headers: headers(),
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`vision face failed (${res.status})`);
  const ab = await res.arrayBuffer();
  return { bytes: Buffer.from(ab), contentType: res.headers.get("content-type") || "image/jpeg" };
}

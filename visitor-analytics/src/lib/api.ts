import type {
  OverviewResponse,
  GuestsResponse,
  GuestProfile,
  SocialResponse,
  SocialPairInsight,
  FloorResponse,
  FloorPerson,
  Venue,
  ApiDateWindow,
  GuestMapPoint,
  TopVisitor,
  ChurnRiskGuest,
  TrafficWeatherDay,
} from "./types";
import { BASE_PATH } from "./config";

export interface WorkspaceInit {
  venues: Venue[];
  defaultVenueId: string;
  mode?: "demo" | "live";
  mapped?: boolean;
  owner?: { email: string; name: string };
}

/** Next.js basePath — raw fetch() does not prepend it automatically. */
const BASE = BASE_PATH;

function apiUrl(path: string): string {
  if (path.startsWith("http")) return path;
  return `${BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(apiUrl(url), { headers: { Accept: "application/json" } });
  if (!res.ok) {
    let detail: string | undefined;
    try {
      const body = await res.json();
      detail = body?.detail ?? body?.error;
    } catch {
      /* ignore */
    }
    throw new Error(detail || `Запрос завершился с ошибкой (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export async function fetchWorkspace(): Promise<WorkspaceInit> {
  return getJson<WorkspaceInit>("/api/workspace");
}

export async function fetchOverview(
  venueId: string,
  range: ApiDateWindow,
  locale: string,
  granularity?: "hour" | "day" | "week",
): Promise<OverviewResponse> {
  const params: Record<string, string> = { venueId, from: range.from, to: range.to, lang: locale };
  if (granularity) params.granularity = granularity;
  const q = new URLSearchParams(params);
  return getJson<OverviewResponse>(`/api/overview?${q}`);
}

export async function fetchTopVisitors(
  venueId: string,
  range: ApiDateWindow,
  locale: string,
  limit = 10,
): Promise<TopVisitor[]> {
  const q = new URLSearchParams({
    venueId,
    from: range.from,
    to: range.to,
    lang: locale,
    limit: String(limit),
  });
  const res = await getJson<{ visitors: TopVisitor[] }>(`/api/overview/top-visitors?${q}`);
  return res.visitors;
}

export async function fetchChurnRisk(
  venueId: string,
  range: ApiDateWindow,
  limit = 8,
): Promise<ChurnRiskGuest[]> {
  const q = new URLSearchParams({
    venueId,
    from: range.from,
    to: range.to,
    limit: String(limit),
  });
  const res = await getJson<{ guests: ChurnRiskGuest[] }>(`/api/overview/churn-risk?${q}`);
  return res.guests;
}

export async function fetchTrafficWeather(
  venueId: string,
  range: ApiDateWindow,
  locale: string,
): Promise<{ city: string; weather: TrafficWeatherDay[] | null }> {
  const q = new URLSearchParams({ venueId, from: range.from, to: range.to, lang: locale });
  return getJson(`/api/overview/context?${q}`);
}

export async function fetchGuests(params: {
  venueId: string;
  range: ApiDateWindow;
  q?: string;
  sort?: string;
  filter?: string;
  page?: number;
  pageSize?: number;
  locale?: string;
}): Promise<GuestsResponse> {
  const sp = new URLSearchParams({
    venueId: params.venueId,
    from: params.range.from,
    to: params.range.to,
    sort: params.sort ?? "visits_desc",
    filter: params.filter ?? "all",
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 20),
    lang: params.locale ?? "ru",
  });
  if (params.q) sp.set("q", params.q);
  return getJson<GuestsResponse>(`/api/guests?${sp}`);
}

export async function fetchGuestProfile(id: string, range: ApiDateWindow, locale: string): Promise<GuestProfile> {
  const q = new URLSearchParams({ from: range.from, to: range.to, lang: locale });
  return getJson<GuestProfile>(`/api/guests/${id}?${q}`);
}

export async function fetchGuestMap(venueId: string, range: ApiDateWindow, locale: string): Promise<GuestMapPoint[]> {
  const q = new URLSearchParams({ venueId, from: range.from, to: range.to, lang: locale });
  const res = await getJson<{ points: GuestMapPoint[] }>(`/api/guests/map?${q}`);
  return res.points;
}

export async function fetchSocial(venueId: string, range: ApiDateWindow, locale: string): Promise<SocialResponse> {
  const q = new URLSearchParams({ venueId, from: range.from, to: range.to, lang: locale });
  return getJson<SocialResponse>(`/api/social?${q}`);
}

export async function fetchPairInsight(
  venueId: string,
  range: ApiDateWindow,
  a: string,
  b: string,
  locale: string,
): Promise<SocialPairInsight> {
  const q = new URLSearchParams({ venueId, from: range.from, to: range.to, a, b, lang: locale });
  return getJson<SocialPairInsight>(`/api/social/pair?${q}`);
}

export async function fetchFloor(venueId: string, offset = 0): Promise<FloorResponse> {
  const q = new URLSearchParams({ venueId, offset: String(Math.max(0, offset)) });
  return getJson<FloorResponse>(`/api/floor?${q}`);
}

export async function lookupFloorGuest(venueId: string, query: string): Promise<FloorPerson | null> {
  const q = new URLSearchParams({ venueId, q: query });
  const res = await getJson<{ person: FloorPerson | null }>(`/api/floor/lookup?${q}`);
  return res.person;
}

export async function deleteFloorPairSide(
  venueId: string,
  pairId: string,
  side: "a" | "b",
): Promise<void> {
  const q = new URLSearchParams({ venueId });
  const res = await fetch(apiUrl(`/api/floor/pairs/${encodeURIComponent(pairId)}/delete?${q}`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ side }),
  });
  if (!res.ok) throw new Error("delete failed");
}

export async function resolveFloorPair(venueId: string, pairId: string, same: boolean): Promise<void> {
  const q = new URLSearchParams({ venueId });
  const res = await fetch(apiUrl(`/api/floor/pairs/${encodeURIComponent(pairId)}?${q}`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ same }),
  });
  if (!res.ok) throw new Error("resolve failed");
}

export async function setEmployee(id: string, isEmployee: boolean, locale: string): Promise<GuestProfile> {
  const res = await fetch(apiUrl(`/api/guests/${id}/employee?lang=${locale}`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ isEmployee }),
  });
  if (!res.ok) throw new Error("employee update failed");
  return res.json();
}

/* Query keys for React Query cache invalidation. Locale is included so a
 * language switch re-fetches with localized backend strings. */
export const qk = {
  workspace: ["workspace"] as const,
  overview: (venueId: string, from: string, to: string, locale: string, granularity?: string) =>
    ["overview", venueId, from, to, locale, granularity ?? "auto"] as const,
  topVisitors: (venueId: string, from: string, to: string, locale: string, limit = 10) =>
    ["topVisitors", venueId, from, to, locale, limit] as const,
  churnRisk: (venueId: string, from: string, to: string) =>
    ["churnRisk", venueId, from, to] as const,
  trafficWeather: (venueId: string, from: string, to: string, locale: string) =>
    ["trafficWeather", venueId, from, to, locale] as const,
  guests: (
    venueId: string,
    from: string,
    to: string,
    q: string,
    sort: string,
    filter: string,
    page: number,
    locale: string,
  ) => ["guests", venueId, from, to, q, sort, filter, page, locale] as const,
  profile: (id: string, from: string, to: string, locale: string) =>
    ["profile", id, from, to, locale] as const,
  guestMap: (venueId: string, from: string, to: string, locale: string) =>
    ["guestMap", venueId, from, to, locale] as const,
  social: (venueId: string, from: string, to: string, locale: string) =>
    ["social", venueId, from, to, locale] as const,
  floor: (venueId: string, offset = 0) => ["floor", venueId, offset] as const,
  pair: (venueId: string, from: string, to: string, a: string, b: string, locale: string) =>
    ["pair", venueId, from, to, a, b, locale] as const,
};

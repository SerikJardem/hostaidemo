import type { TrafficWeatherDay, WeatherKind } from "./types";

/** Almaty centre. Current HostAI venues are in this city. */
const LAT = 43.238;
const LON = 76.945;
const TZ = "Asia/Almaty";

interface CacheEntry {
  exp: number;
  days: TrafficWeatherDay[] | null;
}

const cache = new Map<string, CacheEntry>();
const OK_MS = 60 * 60 * 1000;
const FAIL_MS = 2 * 60 * 1000;

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, "0")}-${String(utc.getUTCDate()).padStart(2, "0")}`;
}

function todayAlmaty(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

function spanDays(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86400000);
}

function classify(code: number | null, lang: "ru" | "en"): { summary: string; kind: WeatherKind | null } {
  const ru = lang !== "en";
  if (code == null) return { summary: "", kind: null };
  if (code === 0) return { summary: ru ? "ясно" : "clear", kind: "clear" };
  if (code <= 3) return { summary: ru ? "облачно" : "cloudy", kind: "cloud" };
  if (code === 45 || code === 48) return { summary: ru ? "туман" : "fog", kind: "fog" };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { summary: ru ? "дождь" : "rain", kind: "rain" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { summary: ru ? "снег" : "snow", kind: "snow" };
  if (code >= 95) return { summary: ru ? "гроза" : "storm", kind: "storm" };
  return { summary: ru ? "переменно" : "mixed", kind: "mixed" };
}

function isWet(code: number | null, precip: number | null): boolean {
  if ((precip ?? 0) >= 1) return true;
  if (code == null) return false;
  return (code >= 51 && code <= 67) || (code >= 71 && code <= 77) || (code >= 80 && code <= 86) || code >= 95;
}

interface DailyPayload {
  daily?: {
    time?: string[];
    temperature_2m_mean?: Array<number | null>;
    precipitation_sum?: Array<number | null>;
    weather_code?: Array<number | null>;
  };
}

function parseDaily(body: DailyPayload, lang: "ru" | "en"): TrafficWeatherDay[] {
  const time = body.daily?.time ?? [];
  const temps = body.daily?.temperature_2m_mean ?? [];
  const precips = body.daily?.precipitation_sum ?? [];
  const codes = body.daily?.weather_code ?? [];
  return time.map((date, i) => {
    const tempC = temps[i] == null ? null : Math.round(temps[i]! * 10) / 10;
    const precipMm = precips[i] == null ? null : Math.round(precips[i]! * 10) / 10;
    const code = codes[i] ?? null;
    const { summary, kind } = classify(code, lang);
    return {
      date,
      tempC,
      precipMm,
      summary,
      kind,
      wet: isWet(code, precipMm),
    };
  });
}

async function pull(url: string, lang: "ru" | "en"): Promise<TrafficWeatherDay[] | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const body = (await res.json()) as DailyPayload;
    const days = parseDaily(body, lang);
    return days.length ? days : null;
  } catch {
    return null;
  }
}

/**
 * Daily temperature and precipitation for Almaty.
 * Returns null when the weather service does not answer. Never throws.
 */
export async function fetchAlmatyWeather(
  from: string,
  to: string,
  lang: "ru" | "en" = "ru",
): Promise<TrafficWeatherDay[] | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) return null;
  const key = `${from}|${to}|${lang}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.days;

  const today = todayAlmaty();
  const age = spanDays(from, today);
  const daily = "weather_code,temperature_2m_mean,precipitation_sum";
  const base = `latitude=${LAT}&longitude=${LON}&daily=${daily}&timezone=${encodeURIComponent(TZ)}`;
  let days: TrafficWeatherDay[] | null = null;
  if (age >= 0 && age <= 92 && spanDays(from, to) <= 100) {
    const past = Math.min(92, Math.max(0, age));
    days = await pull(
      `https://api.open-meteo.com/v1/forecast?${base}&past_days=${past}&forecast_days=1`,
      lang,
    );
  }
  if (!days) {
    days = await pull(
      `https://archive-api.open-meteo.com/v1/archive?${base}&start_date=${from}&end_date=${to}`,
      lang,
    );
  }
  if (days) {
    const end = addDays(to, 1);
    days = days.filter((d) => d.date >= from && d.date < end);
  }
  cache.set(key, { exp: Date.now() + (days ? OK_MS : FAIL_MS), days });
  return days;
}

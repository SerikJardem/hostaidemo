import type { TrendPoint, TrafficWeatherDay, WeatherKind } from "./types";
import { calendarMarks, type CalendarEvent } from "./city-calendar";

export interface JoinedTrendPoint extends TrendPoint {
  tempC: number | null;
  precipMm: number | null;
  summary: string;
  kind: WeatherKind | null;
  wet: boolean;
  events: CalendarEvent[];
  payday: boolean;
}

const KIND_RANK: WeatherKind[] = ["snow", "storm", "rain", "fog", "cloud", "clear", "mixed"];

/** Most common condition. A tie keeps the more notable type (snow before rain before cloud). */
function primaryKind(kinds: WeatherKind[]): WeatherKind | null {
  if (!kinds.length) return null;
  const counts = new Map<WeatherKind, number>();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  let best: WeatherKind | null = null;
  let bestN = 0;
  for (const kind of KIND_RANK) {
    const n = counts.get(kind) ?? 0;
    if (n > bestN) {
      best = kind;
      bestN = n;
    }
  }
  return best;
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, "0")}-${String(utc.getUTCDate()).padStart(2, "0")}`;
}

function avg(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round((values.reduce((s, n) => s + n, 0) / values.length) * 10) / 10;
}

/**
 * Attach weather and calendar marks to trend buckets.
 * Day buckets match the count-day label. Week buckets roll up the seven days from that label.
 */
export function joinTrafficContext(
  points: TrendPoint[],
  weather: TrafficWeatherDay[] | null,
  from: string,
  to: string,
  granularity: "hour" | "day" | "week",
  lang: "ru" | "en",
): JoinedTrendPoint[] {
  const marks = calendarMarks(from, to, lang);
  const byDate = new Map((weather ?? []).map((d) => [d.date, d]));

  const blank = {
    tempC: null as number | null,
    precipMm: null as number | null,
    summary: "",
    kind: null as WeatherKind | null,
    wet: false,
    events: [] as CalendarEvent[],
    payday: false,
  };

  if (granularity === "hour") {
    return points.map((p) => ({ ...p, ...blank }));
  }

  return points.map((p) => {
    const dates = granularity === "week"
      ? Array.from({ length: 7 }, (_, i) => addDays(p.date, i)).filter((d) => d >= from && d <= to)
      : [p.date];
    const temps: number[] = [];
    let precip = 0;
    let precipKnown = false;
    let wet = false;
    const events: CalendarEvent[] = [];
    let payday = false;
    const summaries: string[] = [];
    const kinds: WeatherKind[] = [];
    for (const date of dates) {
      const w = byDate.get(date);
      if (w?.tempC != null) temps.push(w.tempC);
      if (w?.precipMm != null) {
        precip += w.precipMm;
        precipKnown = true;
      }
      if (w?.wet) wet = true;
      if (w?.summary) summaries.push(w.summary);
      if (w?.kind) kinds.push(w.kind);
      const mark = marks.get(date);
      if (mark) {
        events.push(...mark.events);
        if (mark.payday) payday = true;
      }
    }
    const seen = new Set<string>();
    const uniqueEvents = events.filter((e) => {
      if (seen.has(e.title)) return false;
      seen.add(e.title);
      return true;
    });
    return {
      ...p,
      tempC: avg(temps),
      precipMm: precipKnown ? Math.round(precip * 10) / 10 : null,
      summary: summaries[0] ?? "",
      kind: primaryKind(kinds),
      wet,
      events: uniqueEvents,
      payday,
    };
  });
}

function mean(values: number[]): number | null {
  if (values.length < 2) return null;
  return Math.round(values.reduce((s, n) => s + n, 0) / values.length);
}

export function layerContrast(
  points: JoinedTrendPoint[],
  pick: (p: JoinedTrendPoint) => boolean,
): { on: number; off: number } | null {
  const on = points.filter(pick).map((p) => p.current);
  const off = points.filter((p) => !pick(p)).map((p) => p.current);
  const a = mean(on);
  const b = mean(off);
  if (a == null || b == null) return null;
  return { on: a, off: b };
}

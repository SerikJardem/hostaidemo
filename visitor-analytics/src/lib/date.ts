import { format, parseISO, differenceInCalendarDays } from "date-fns";
import { enUS, ru } from "date-fns/locale";
import { addIsoDays, countDayKey } from "./count-day";
import type { DateRangePreset, Locale } from "./types";

/** "Today" anchor. We use the real current date. Seed data is generated relative to now. */
export function today(): Date {
  return new Date();
}

export function toIsoDate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

export function fromIsoDate(s: string): Date {
  return parseISO(s);
}

/** Parse an ISO datetime string like "yyyy-MM-ddTHH:00" (used by hourly trend). */
export function fromIsoDateTime(s: string): Date {
  return parseISO(s);
}

/**
 * Resolve a preset + optional custom window into absolute from/to ISO dates.
 * The window is inclusive on both ends.
 */
export function resolveRange(
  preset: DateRangePreset,
  customFrom?: string,
  customTo?: string,
): { from: string; to: string } {
  const endKey = countDayKey(today());
  if (preset === "custom") {
    const from = (customFrom || addIsoDays(endKey, -29)).slice(0, 10);
    const to = (customTo || endKey).slice(0, 10);
    return { from, to };
  }
  const days = preset === "7d" ? 7 : preset === "30d" ? 30 : 90;
  return { from: addIsoDays(endKey, -(days - 1)), to: endKey };
}

/** Equivalent previous period (same length, immediately before `from`). */
export function previousRange(from: string, to: string): { from: string; to: string } {
  const start = from.slice(0, 10);
  const end = to.slice(0, 10);
  const length = Math.max(1, differenceInCalendarDays(parseISO(end), parseISO(start)) + 1);
  return { from: addIsoDays(start, -length), to: addIsoDays(start, -1) };
}

export function rangeLabel(from: string, to: string, locale: Locale = "ru"): string {
  const f = fromIsoDate(from);
  const t = fromIsoDate(to);
  const days = differenceInCalendarDays(t, f) + 1;
  const l = locale === "en" ? enUS : ru;
  const daysLabel = locale === "en" ? `${days} d` : `${days} дн.`;
  const open = locale === "en" ? "from 06:00" : "с 06:00";
  return `${format(f, "d MMM", { locale: l })} – ${format(t, "d MMM yyyy", { locale: l })} · ${daysLabel} · ${open}`;
}

export function formatRelativeDays(iso: string | null, locale: Locale = "ru"): string | null {
  if (!iso) return null;
  const nowKey = countDayKey(today());
  const thenKey = iso.includes("T") ? countDayKey(new Date(iso)) : iso.slice(0, 10);
  const diff = differenceInCalendarDays(parseISO(nowKey), parseISO(thenKey));
  if (locale === "en") {
    if (diff <= 0) return "today";
    if (diff === 1) return "yesterday";
    if (diff < 7) return `${diff} days ago`;
    if (diff < 30) return `${Math.floor(diff / 7)} wk ago`;
    return format(fromIsoDate(iso), "d MMM yyyy", { locale: enUS });
  }
  if (diff <= 0) return "сегодня";
  if (diff === 1) return "вчера";
  if (diff < 7) return `${diff} дн. назад`;
  if (diff < 30) return `${Math.floor(diff / 7)} нед. назад`;
  return format(fromIsoDate(iso), "d MMM yyyy", { locale: ru });
}

export function formatDateTime(iso: string, locale: Locale = "ru"): string {
  return format(fromIsoDate(iso), "d MMM yyyy, HH:mm", { locale: locale === "en" ? enUS : ru });
}

export function formatDate(iso: string, locale: Locale = "ru"): string {
  return format(fromIsoDate(iso), "d MMM yyyy", { locale: locale === "en" ? enUS : ru });
}

export function formatTime(iso: string): string {
  return format(fromIsoDate(iso), "HH:mm");
}

/** Compact last-visit for one-row lists: dd.mm, HH:mm (no year). */
export function formatCompactDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return format(fromIsoDate(iso), "dd.MM, HH:mm");
}

/** Creation date only: dd.mm.yy or dd.MM.yyyy — no time. */
export function formatCompactDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return format(fromIsoDate(iso), "dd.MM.yy");
}

const WEEKDAY_LABELS_RU = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const WEEKDAY_LABELS_EN = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

/** Calendar yyyy-MM-dd → local noon (stable weekday; avoids UTC parseISO day-shift). */
export function calendarDateAtNoon(isoDate: string): Date {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function weekdayLabel(iso: string, locale: Locale = "ru"): string {
  const labels = locale === "en" ? WEEKDAY_LABELS_EN : WEEKDAY_LABELS_RU;
  return labels[calendarDateAtNoon(iso).getDay()];
}

/** Trend / axis: "Пн 24 окт." / "Mon 24 Oct" (day + month; hour adds time). */
export function formatTrendTick(
  iso: string,
  locale: Locale = "ru",
  granularity: "hour" | "day" | "week" = "day",
): string {
  const dateLocale = locale === "en" ? enUS : ru;
  const wd = weekdayLabel(iso, locale);
  if (granularity === "hour") {
    const dt = fromIsoDateTime(iso);
    return `${wd} ${format(dt, "d MMM HH:mm", { locale: dateLocale })}`;
  }
  const dt = calendarDateAtNoon(iso);
  return `${wd} ${format(dt, "d MMM", { locale: dateLocale })}`;
}

/** @deprecated Prefer weekdayLabel(iso, locale). Kept for callers expecting RU-only. */
export const WEEKDAY_LABELS = WEEKDAY_LABELS_RU;

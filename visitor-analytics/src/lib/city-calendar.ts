/**
 * Calendar marks that can move venue traffic in Almaty.
 * These are annotations on the trend chart. They are not visit metrics.
 *
 * Holidays follow the 2026 official list on gov.kz (Labour Code art. 85):
 * a Saturday holiday moves the day off to Monday (+2), a Sunday holiday to Monday (+1).
 * 7 January and Qurban Ait do not transfer.
 * Almaty City Day is the third Sunday of September, with the Saturday before.
 */

export interface CalendarEvent {
  title: string;
  kind: "holiday" | "city";
}

export interface CalendarMark {
  events: CalendarEvent[];
  /** 10th and 25th — common private-sector pay dates in Kazakhstan. */
  payday: boolean;
}

const KURBAN_AIT: Record<number, string> = {
  2025: "2025-06-06",
  2026: "2026-05-27",
};

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return iso(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

function weekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Third Sunday of September, plus the Saturday of that weekend. */
function almatyCityDays(year: number): string[] {
  let sundays = 0;
  for (let day = 1; day <= 30; day++) {
    const date = iso(year, 9, day);
    if (weekday(date) === 0) {
      sundays++;
      if (sundays === 3) return [addDays(date, -1), date];
    }
  }
  return [];
}

function eachDate(from: string, to: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) return [];
  const out: string[] = [];
  let cursor = from;
  for (let i = 0; i < 400 && cursor <= to; i++) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return out;
}

function holidayTable(year: number, lang: "ru" | "en"): Map<string, CalendarEvent> {
  const t = (ru: string, en: string) => (lang === "en" ? en : ru);
  const moved = t("перенос", "moved day off");
  const map = new Map<string, CalendarEvent>();

  const put = (date: string, title: string, transfer: boolean) => {
    map.set(date, { title, kind: "holiday" });
    if (!transfer) return;
    const dow = weekday(date);
    if (dow === 6) map.set(addDays(date, 2), { title: `${title} · ${moved}`, kind: "holiday" });
    if (dow === 0) map.set(addDays(date, 1), { title: `${title} · ${moved}`, kind: "holiday" });
  };

  put(iso(year, 1, 1), t("Новый год", "New Year"), true);
  put(iso(year, 1, 2), t("Новый год", "New Year"), true);
  put(iso(year, 1, 7), t("Рождество", "Orthodox Christmas"), false);
  put(iso(year, 3, 8), t("8 Марта", "Women's Day"), true);
  put(iso(year, 3, 21), t("Наурыз", "Nauryz"), true);
  put(iso(year, 3, 22), t("Наурыз", "Nauryz"), true);
  put(iso(year, 3, 23), t("Наурыз", "Nauryz"), true);
  put(iso(year, 5, 1), t("День единства", "Unity Day"), true);
  put(iso(year, 5, 7), t("День защитника Отечества", "Defender of the Fatherland Day"), true);
  put(iso(year, 5, 9), t("День Победы", "Victory Day"), true);
  const kurban = KURBAN_AIT[year];
  if (kurban) put(kurban, t("Курбан айт", "Qurban Ait"), false);
  put(iso(year, 7, 6), t("День столицы", "Capital Day"), true);
  put(iso(year, 10, 25), t("День Республики", "Republic Day"), true);
  put(iso(year, 12, 16), t("День Независимости", "Independence Day"), true);

  const cityTitle = t("День города Алматы", "Almaty City Day");
  for (const date of almatyCityDays(year)) {
    map.set(date, { title: cityTitle, kind: "city" });
  }
  return map;
}

const yearCache = new Map<string, Map<string, CalendarEvent>>();

function holidaysFor(year: number, lang: "ru" | "en"): Map<string, CalendarEvent> {
  const key = `${year}:${lang}`;
  const hit = yearCache.get(key);
  if (hit) return hit;
  const built = holidayTable(year, lang);
  yearCache.set(key, built);
  return built;
}

/** Marks for each calendar date in [from, to], inclusive. */
export function calendarMarks(from: string, to: string, lang: "ru" | "en" = "ru"): Map<string, CalendarMark> {
  const out = new Map<string, CalendarMark>();
  const years = new Map<number, Map<string, CalendarEvent>>();
  for (const date of eachDate(from, to)) {
    const year = Number(date.slice(0, 4));
    let table = years.get(year);
    if (!table) {
      table = holidaysFor(year, lang);
      years.set(year, table);
    }
    const event = table.get(date);
    const day = Number(date.slice(8, 10));
    out.set(date, {
      events: event ? [event] : [],
      payday: day === 10 || day === 25,
    });
  }
  return out;
}

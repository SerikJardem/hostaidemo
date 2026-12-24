/** The 24-hour count point. A count day runs 06:00 → next 06:00 in the venue zone. */
export const COUNT_DAY_START_HOUR = 6;
export const VENUE_TZ = "Asia/Almaty";

/** Date label of the count day that contains `now`: the calendar date of its 06:00 open. */
export function countDayKey(now: Date = new Date(), timeZone: string = VENUE_TZ): string {
  const shifted = new Date(now.getTime() - COUNT_DAY_START_HOUR * 3_600_000);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(shifted);
  const grab = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  return `${grab("year")}-${grab("month")}-${grab("day")}`;
}

export function addIsoDays(iso: string, days: number): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, "0")}-${String(utc.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Overview chart color system. Values are CSS variables (light + dark) defined
 * in src/app/globals.css under `--viz-*`. Do not hardcode hex in charts.
 *
 * 1. Neutral gray = "bulk / no signal". Used for one-time guests AND for
 *    unknown gender, so gray means the same thing everywhere: the part of the
 *    base that carries no insight. It is intentionally light so the signal wins.
 *
 * 2. Loyalty (new vs returning donut + frequency bars):
 *      1 visit / Разовые    → neutral (bulk)
 *      2–3 / Повторные      → brand amber (returning)
 *      4+                   → green (`--good`) — loyal core
 *    "Повторные" in the donut equals 2–3 + 4+ in the bars, so it takes brand
 *    amber (the shared returning signal); green is reserved for the 4+ bar.
 *
 * 3. Demographics never use brand/loyalty hues:
 *      male    → slate
 *      female  → dusty rose
 *      unknown → neutral
 *    Age bars are stacked male / female / unknown with those same colors.
 *
 * Teal (`--info`) is reserved for traffic over time (trend chart).
 */

export const OVERVIEW_COLORS = {
  neutral: "var(--viz-neutral)",
  oneTime: "var(--viz-neutral)",
  repeat: "var(--viz-loyal-repeat)",
  frequent: "var(--viz-loyal-core)",
  male: "var(--viz-demo-male)",
  female: "var(--viz-demo-female)",
  unknown: "var(--viz-neutral)",
  ageBar: "var(--viz-demo-age)",
  empty: "var(--muted)",
} as const;

export function frequencyColor(bucket: "1" | "2-3" | "4+" | string): string {
  if (bucket === "4+") return OVERVIEW_COLORS.frequent;
  if (bucket === "2-3") return OVERVIEW_COLORS.repeat;
  return OVERVIEW_COLORS.oneTime;
}

/** Ring on pair avatars. Same roles as the frequency chart: 1 gray, 2–3 amber, 4+ green. */
export function segmentRingColor(segment: string): string {
  if (segment === "frequent") return OVERVIEW_COLORS.frequent;
  if (segment === "returning") return OVERVIEW_COLORS.repeat;
  return OVERVIEW_COLORS.oneTime;
}

const countFormatter = new Intl.NumberFormat("ru-RU");

export function formatCount(value: number): string {
  return countFormatter.format(value);
}

/** Share as a whole percent; non-zero slices never round down to "0%". */
export function formatShare(part: number, total: number): string {
  if (!total || part <= 0) return "0%";
  const pct = (part / total) * 100;
  if (pct < 1) return "<1%";
  return `${Math.round(pct)}%`;
}

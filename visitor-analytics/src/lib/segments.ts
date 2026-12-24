import type { GuestSegment } from "@/lib/types";

/** Color tokens for guest segments, used consistently across all graphs. */
export const SEGMENT_COLORS: Record<GuestSegment, string> = {
  new: "#d97706", // amber — one-time in period
  returning: "#0d9488", // teal — repeat 2–3
  frequent: "#7c3aed", // violet — 4+
  employee: "#9ca3af", // gray — staff (excluded from analytics anyway)
};

/** RU labels — keep in sync with overview.charts.sankey + METRICS.md */
export const SEGMENT_LABELS: Record<GuestSegment, string> = {
  new: "Разовые",
  returning: "Повторные",
  frequent: "Частые",
  employee: "Сотрудники",
};

export const SEGMENT_DESCRIPTIONS: Record<Exclude<GuestSegment, "employee">, string> = {
  new: "Ровно 1 посещение (день) в выбранном периоде.",
  returning: "2–3 посещения (дня) в периоде — повторные.",
  frequent: "4 и более посещений за период — ядро базы.",
};

export const STRENGTH_COLORS = {
  strong: "#d97706", // brand amber
  preliminary: "#eab308", // gold
} as const;

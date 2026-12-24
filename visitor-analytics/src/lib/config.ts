/** Runtime / build config for demo (/demoanalytics) vs live owner analytics (/analytics). */

export type DataMode = "demo" | "live";

function env(name: string, fallback = ""): string {
  return (process.env[name] || fallback).trim();
}

/**
 * IMPORTANT: read NEXT_PUBLIC_* via static property access so Next.js inlines
 * them into the client bundle. Dynamic `process.env[name]` stays undefined in
 * the browser and wrongly falls back to demo (/demoanalytics + marketing nav).
 *
 * Live owner analytics uses BASE_PATH="/analytics" (pages, API and assets all
 * under /analytics). Demo uses BASE_PATH="/demoanalytics".
 */
export const BASE_PATH =
  (process.env.NEXT_PUBLIC_BASE_PATH || process.env.BASE_PATH || "/demoanalytics").replace(/\/$/, "") ||
  "/demoanalytics";

export const DATA_MODE: DataMode =
  process.env.NEXT_PUBLIC_DATA_MODE === "live" || process.env.DATA_MODE === "live"
    ? "live"
    : "demo";

export const IS_LIVE = DATA_MODE === "live";

/**
 * Marketing chrome (landing nav: Демо аналитика / Демо бот / Контакт).
 * Always off — /demoanalytics must match production /analytics so prospects
 * see the real owner product chrome. Landing CTAs still link into the demo.
 */
export const SHOW_MARKETING_NAV = false;

/**
 * Owner login path, base path included.
 * Live: https://www.hostai.kz/analytics/login (hostai.kz/login redirects here).
 */
export const PUBLIC_LOGIN_PATH = process.env.NEXT_PUBLIC_PUBLIC_LOGIN_PATH || `${BASE_PATH}/login`;

export const PUBLIC_SITE_ORIGIN =
  process.env.NEXT_PUBLIC_SITE_ORIGIN || "https://www.hostai.kz";

/** Absolute login URL for redirects (middleware / logout). */
export function publicLoginUrl(origin?: string | null): string {
  if (PUBLIC_LOGIN_PATH.startsWith("http")) return PUBLIC_LOGIN_PATH;
  const base = (origin || PUBLIC_SITE_ORIGIN).replace(/\/$/, "");
  return `${base}${PUBLIC_LOGIN_PATH.startsWith("/") ? "" : "/"}${PUBLIC_LOGIN_PATH}`;
}

/** Dashboard home as a full URL path (for plain links; the Next router wants "/"). */
export const DASHBOARD_PATH = BASE_PATH || "/";

export const SESSION_COOKIE = "hostai_owner_session";

export const SESSION_SECRET = env("SESSION_SECRET", "dev-only-change-me");

export const VISION_BASE_URL = env("VISION_BASE_URL", "").replace(/\/$/, "");

export const DASHBOARD_API_KEY = env("DASHBOARD_API_KEY");

/** Google Sheet ID for owners tab (auth + ops ledger; see TENANTS.md). */
export const OWNERS_SHEET_ID = env("OWNERS_SHEET_ID");

/** Wide range so reordered ops columns never clip email/password/active. */
export const OWNERS_SHEET_RANGE = env("OWNERS_SHEET_RANGE", "owners!A:Z");

/** JSON array fallback when Sheet is unset: [{email,venue_id,password,name,active}] */
export const OWNERS_JSON = env("OWNERS_JSON");

export const GOOGLE_SERVICE_ACCOUNT_JSON = env("GOOGLE_SERVICE_ACCOUNT_JSON");

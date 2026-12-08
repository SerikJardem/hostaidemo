import type { Locale } from "@/lib/types";

/** CIS (+ nearby Russian-speaking markets): default RU. Everywhere else: EN. */
const CIS_COUNTRIES = new Set([
  "AM",
  "AZ",
  "BY",
  "GE",
  "KG",
  "KZ",
  "MD",
  "RU",
  "TJ",
  "TM",
  "UA",
  "UZ",
]);

export function langFromCountry(code: string | undefined | null): Locale {
  return CIS_COUNTRIES.has(String(code || "").toUpperCase()) ? "ru" : "en";
}

export async function detectLocaleFromGeo(): Promise<Locale> {
  try {
    const res = await fetch("https://get.geojs.io/v1/ip/country.json", {
      credentials: "omit",
    });
    if (!res.ok) return "ru";
    const data = (await res.json()) as { country?: string; country_code?: string };
    return langFromCountry(data.country || data.country_code);
  } catch {
    return "ru";
  }
}

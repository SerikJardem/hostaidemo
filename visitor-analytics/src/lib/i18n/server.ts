// Server-side access to the bilingual dictionary.
// The analytics functions import these to produce locale-aware strings
// (insights, cohort labels, caveats, explanations, methodNote) instead of
// hardcoding Russian.

import { dictionaries, type Dict } from "./dictionary";
import type { Locale } from "@/lib/types";

export function getDict(locale: Locale): Dict {
  return dictionaries[locale] ?? dictionaries.ru;
}

/** Russian plural helper (RU only; EN uses a simple 's' path). */
export function pluralRu(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

/** English plural: 1 -> singular, else plural. */
export function pluralEn(n: number, singular: string, plural: string): string {
  return n === 1 ? singular : plural;
}

"use client";

import { useMemo } from "react";
import { useI18n } from "./store";
import { dictionaries, type Dict } from "./dictionary";

/**
 * Hook returning the active dictionary and a `t()` template helper.
 * Usage:
 *   const { t, locale } = useT();
 *   t("overview.title")                       // deep key path
 *   t("guests.found", { n: 12 })              // interpolation
 */
export function useT() {
  const locale = useI18n((s) => s.locale);
  return useMemo(() => {
    const dict = dictionaries[locale];
    const t = (path: string, vars?: Record<string, string | number>): string => {
      const val = resolve(dict, path);
      if (val === undefined) return path;
      if (vars) {
        return val.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
      }
      return val;
    };
    return { t, locale, dict };
  }, [locale]);
}

/** Resolve a dot-path against the dictionary; returns the string or undefined. */
function resolve(dict: Dict, path: string): string | undefined {
  const parts = path.split(".");
  let cur: unknown = dict;
  for (const p of parts) {
    if (cur && typeof cur === "object" && p in cur) {
      cur = (cur as Record<string, unknown>)[p];
    } else {
      return undefined;
    }
  }
  return typeof cur === "string" ? cur : undefined;
}

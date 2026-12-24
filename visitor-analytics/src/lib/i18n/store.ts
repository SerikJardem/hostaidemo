"use client";

import { create } from "zustand";
import type { Locale } from "@/lib/types";
import { detectLocaleFromGeo } from "./geo-lang";

const LANG_KEY = "hostai-lang";

function readStoredLocale(): Locale | null {
  if (typeof window === "undefined") return null;
  try {
    const v = localStorage.getItem(LANG_KEY);
    if (v === "en" || v === "ru") return v;
  } catch {
    /* ignore */
  }
  return null;
}

interface I18nState {
  locale: Locale;
  geoResolved: boolean;
  setLocale: (l: Locale) => void;
  toggle: () => void;
  /** Resolve initial locale from IP geo when the user has no saved preference. */
  resolveGeoLocale: () => Promise<void>;
}

export const useI18n = create<I18nState>((set, get) => ({
  locale: readStoredLocale() ?? "ru",
  geoResolved: Boolean(readStoredLocale()),
  setLocale: (l) => {
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* ignore */
    }
    set({ locale: l, geoResolved: true });
  },
  toggle: () => {
    const next = get().locale === "ru" ? "en" : "ru";
    get().setLocale(next);
  },
  resolveGeoLocale: async () => {
    if (readStoredLocale() || get().geoResolved) {
      set({ geoResolved: true });
      return;
    }
    const locale = await detectLocaleFromGeo();
    // Prefer a choice the user may have made while the request was in flight.
    if (readStoredLocale()) {
      set({ geoResolved: true });
      return;
    }
    try {
      localStorage.setItem(LANG_KEY, locale);
    } catch {
      /* ignore */
    }
    set({ locale, geoResolved: true });
  },
}));

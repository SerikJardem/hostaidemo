"use client";

import * as React from "react";
import { useI18n } from "@/lib/i18n/store";
import { dictionaries } from "@/lib/i18n/dictionary";

/** Keeps <html lang> / title in sync and applies geo default language once. */
export function LocaleSync() {
  const locale = useI18n((s) => s.locale);
  const resolveGeoLocale = useI18n((s) => s.resolveGeoLocale);

  React.useEffect(() => {
    document.documentElement.lang = locale;
    document.title = dictionaries[locale].meta.title;
  }, [locale]);

  React.useEffect(() => {
    void resolveGeoLocale();
  }, [resolveGeoLocale]);

  return null;
}

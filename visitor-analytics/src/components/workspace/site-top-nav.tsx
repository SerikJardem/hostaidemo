"use client";

import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";
import { BASE_PATH, SHOW_MARKETING_NAV } from "@/lib/config";

const LOGO_SRC = `${BASE_PATH || ""}/img/logo-hostai.png`.replace(/\/{2,}/g, "/");

export function SiteTopNav() {
  const { t } = useT();

  // Never render marketing chrome on production owner app (/admin) or login.
  if (!SHOW_MARKETING_NAV) {
    return null;
  }

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0a332c]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a
          href="/"
          className="inline-flex items-center gap-2.5 text-white no-underline"
        >
          <img
            src={LOGO_SRC}
            alt=""
            width={34}
            height={34}
            className="size-[34px] object-contain brightness-0 invert"
          />
          <span className="font-serif text-[22px] font-bold tracking-[-0.02em] sm:text-2xl">
            Host AI
          </span>
        </a>

        <nav
          className="flex flex-wrap items-center gap-2"
          aria-label={t("siteNav.analytics")}
        >
          <a
            href="/demoanalytics"
            className={cn(
              "inline-flex items-center justify-center rounded-xl border border-white/55 px-3.5 py-2.5 text-sm font-bold text-white no-underline transition hover:bg-white/10",
            )}
            aria-current="page"
          >
            {t("siteNav.analytics")}
          </a>
          <a
            href="/demobot/"
            className="inline-flex items-center justify-center rounded-xl border border-white/40 px-3.5 py-2.5 text-sm font-bold text-white no-underline transition hover:bg-white/10"
          >
            {t("siteNav.demo")}
          </a>
          <a
            href="/?lead=1"
            className="inline-flex items-center justify-center rounded-xl border border-transparent bg-white px-3.5 py-2.5 text-sm font-bold text-[#06241f] no-underline transition hover:bg-[#f3f7f5]"
          >
            {t("siteNav.contact")}
          </a>
        </nav>
      </div>
    </header>
  );
}

export function BrandMark({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={LOGO_SRC}
      alt=""
      width={size}
      height={size}
      className={cn("object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}

"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X, ChevronRight } from "lucide-react";
import { useWorkspace } from "@/store/workspace";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";
import type { WorkspacePage } from "@/lib/types";

const STORAGE_KEY = "hostai-tour-hints-v1";

type HintId = "sections" | "dates" | "guestViews" | "socialViews" | "profile";

type HintStep = {
  id: HintId;
  target: string;
  titleKey: string;
  bodyKey: string;
  page?: WorkspacePage | "any";
};

const STEPS: HintStep[] = [
  {
    id: "sections",
    target: "[data-tour='sections']",
    titleKey: "tour.sections.title",
    bodyKey: "tour.sections.body",
    page: "any",
  },
  {
    id: "dates",
    target: "[data-tour='dates']",
    titleKey: "tour.dates.title",
    bodyKey: "tour.dates.body",
    page: "any",
  },
  {
    id: "guestViews",
    target: "[data-tour='guest-views']",
    titleKey: "tour.guestViews.title",
    bodyKey: "tour.guestViews.body",
    page: "guests",
  },
  {
    id: "profile",
    target: "[data-tour='guest-list']",
    titleKey: "tour.profile.title",
    bodyKey: "tour.profile.body",
    page: "guests",
  },
  {
    id: "socialViews",
    target: "[data-tour='social-views']",
    titleKey: "tour.socialViews.title",
    bodyKey: "tour.socialViews.body",
    page: "social",
  },
];

function readDone(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.map(String));
    if (parsed?.done === true) return new Set(STEPS.map((s) => s.id));
  } catch {
    /* ignore */
  }
  return new Set();
}

function writeDone(ids: Set<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    /* ignore */
  }
}

type Anchor = { top: number; left: number; width: number; height: number };

export function TourHints({ ready }: { ready: boolean }) {
  const { t } = useT();
  const page = useWorkspace((s) => s.page);
  const [done, setDone] = React.useState<Set<string>>(() => new Set());
  const [mounted, setMounted] = React.useState(false);
  const [activeId, setActiveId] = React.useState<HintId | null>(null);
  const [anchor, setAnchor] = React.useState<Anchor | null>(null);
  const [pulse, setPulse] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    setDone(readDone());
  }, []);

  const remaining = React.useMemo(() => {
    return STEPS.filter((s) => {
      if (done.has(s.id)) return false;
      if (s.page && s.page !== "any" && s.page !== page) return false;
      return true;
    });
  }, [done, page]);

  const active = remaining.find((s) => s.id === activeId) ?? remaining[0] ?? null;

  React.useEffect(() => {
    if (!ready || !mounted) return;
    if (!active) {
      setActiveId(null);
      setAnchor(null);
      return;
    }
    setActiveId(active.id);

    let cancelled = false;
    let tries = 0;

    const place = () => {
      if (cancelled) return;
      const nodes = Array.from(document.querySelectorAll(active.target)) as HTMLElement[];
      const el =
        nodes.find((n) => {
          const r = n.getBoundingClientRect();
          const style = window.getComputedStyle(n);
          return r.width > 4 && r.height > 4 && style.visibility !== "hidden" && style.display !== "none";
        }) ?? null;
      if (!el) {
        tries += 1;
        if (tries < 16) window.setTimeout(place, 200);
        return;
      }
      const r = el.getBoundingClientRect();
      setAnchor({ top: r.top, left: r.left, width: r.width, height: r.height });
      setPulse(true);
      window.setTimeout(() => setPulse(false), 1600);
      el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    };

    place();
    const onResize = () => place();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [ready, mounted, active?.id, active?.target, page]);

  const markDone = React.useCallback(
    (id: HintId) => {
      setDone((prev) => {
        const next = new Set(prev);
        next.add(id);
        writeDone(next);
        return next;
      });
    },
    [],
  );

  const dismissAll = React.useCallback(() => {
    const all = new Set(STEPS.map((s) => s.id));
    setDone(all);
    writeDone(all);
    setActiveId(null);
  }, []);

  const next = React.useCallback(() => {
    if (!active) return;
    markDone(active.id);
  }, [active, markDone]);

  if (!mounted || !ready || !active || !anchor) return null;

  const tipWidth = 280;
  const gap = 12;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;

  let tipTop = anchor.top + anchor.height + gap;
  let tipLeft = Math.min(Math.max(12, anchor.left), vw - tipWidth - 12);
  let placement: "below" | "above" | "right" = "below";

  if (tipTop + 160 > vh) {
    tipTop = Math.max(12, anchor.top - gap - 150);
    placement = "above";
  }
  if (anchor.left + anchor.width + tipWidth + gap < vw && page !== "overview") {
    // Prefer right of target on wide screens when space allows for side nav
  }
  if (anchor.left > vw * 0.55 && tipLeft + tipWidth > anchor.left) {
    tipLeft = Math.max(12, anchor.left + anchor.width - tipWidth);
  }
  // Sidebar on left: place tip to the right of sidebar nav
  if (active.id === "sections" && anchor.left < 120 && vw >= 768) {
    tipLeft = Math.min(anchor.left + anchor.width + gap, vw - tipWidth - 12);
    tipTop = Math.max(72, anchor.top);
    placement = "right";
  }

  const stepIndex = STEPS.findIndex((s) => s.id === active.id) + 1;
  const stepTotal = STEPS.length;

  return createPortal(
    <>
      <div
        aria-hidden
        className={cn(
          "pointer-events-none fixed z-[80] rounded-xl ring-2 ring-[var(--brand)]/70 transition-opacity duration-500",
          pulse ? "opacity-100" : "opacity-60",
        )}
        style={{
          top: anchor.top - 4,
          left: anchor.left - 4,
          width: anchor.width + 8,
          height: anchor.height + 8,
          boxShadow: pulse
            ? "0 0 0 6px color-mix(in oklab, var(--brand) 18%, transparent)"
            : "0 0 0 3px color-mix(in oklab, var(--brand) 12%, transparent)",
        }}
      />
      <div
        role="dialog"
        aria-labelledby="tour-hint-title"
        className="fixed z-[90] w-[min(280px,calc(100vw-24px))] rounded-2xl border border-border/80 bg-card p-3.5 shadow-xl shadow-black/10 animate-in fade-in zoom-in-95 duration-200"
        style={{ top: tipTop, left: tipLeft }}
        data-placement={placement}
      >
        <div className="mb-1.5 flex items-start justify-between gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t("tour.progress", { n: stepIndex, total: stepTotal })}
          </p>
          <button
            type="button"
            onClick={dismissAll}
            className="rounded-md p-0.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
            aria-label={t("tour.skip")}
          >
            <X className="size-3.5" />
          </button>
        </div>
        <h3 id="tour-hint-title" className="text-sm font-semibold leading-snug tracking-tight">
          {t(active.titleKey)}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t(active.bodyKey)}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={dismissAll}
            className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
          >
            {t("tour.skip")}
          </button>
          <button
            type="button"
            onClick={next}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--brand)] px-2.5 text-xs font-semibold text-[var(--brand-foreground)] transition hover:opacity-90"
          >
            {remaining.length <= 1 ? t("tour.done") : t("tour.next")}
            {remaining.length > 1 ? <ChevronRight className="size-3.5" /> : null}
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}

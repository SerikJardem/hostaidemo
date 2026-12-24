"use client";

import * as React from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { BASE_PATH } from "@/lib/config";
import { TrendingUp, TrendingDown, Minus, AlertTriangle, Inbox, Loader2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";

/* ----------------------------- Guest avatar ----------------------------- */

const AVATAR_GRADIENTS = [
  "from-amber-200 to-orange-300 text-amber-900",
  "from-emerald-200 to-teal-300 text-emerald-900",
  "from-rose-200 to-pink-300 text-rose-900",
  "from-violet-200 to-fuchsia-300 text-violet-900",
  "from-stone-200 to-stone-300 text-stone-800",
  "from-lime-200 to-green-300 text-lime-900",
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function gradientFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length];
}

const ASSET_BASE = BASE_PATH;

function resolveAssetUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http") || url.startsWith(ASSET_BASE)) return url;
  return `${ASSET_BASE}${url.startsWith("/") ? url : `/${url}`}`;
}

/** After the photo dialog closes, swallow the same click so it does not hit a parent row (guest sheet). */
function swallowClosingClick() {
  const swallow = (ev: Event) => {
    ev.preventDefault();
    ev.stopPropagation();
  };
  document.addEventListener("click", swallow, true);
  document.addEventListener("pointerup", swallow, true);
  window.setTimeout(() => {
    document.removeEventListener("click", swallow, true);
    document.removeEventListener("pointerup", swallow, true);
  }, 120);
}

export function GuestAvatar({
  name,
  photoUrl,
  refCode,
  className,
}: {
  name: string;
  photoUrl?: string | null;
  refCode?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const grad = gradientFor(refCode ?? name);
  const src = resolveAssetUrl(photoUrl);
  const avatar = (
    <Avatar className={cn("size-9 ring-1 ring-border", className)}>
      {src ? <AvatarImage src={src} alt={name} /> : null}
      <AvatarFallback className={cn("bg-gradient-to-br text-xs font-semibold", grad)}>
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );

  if (!src) return avatar;

  const closePhoto = React.useCallback(() => {
    setOpen(false);
    swallowClosingClick();
  }, []);

  return (
    <>
      <button
        type="button"
        className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={name}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setOpen(true);
        }}
      >
        {avatar}
      </button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            closePhoto();
            return;
          }
          setOpen(true);
        }}
      >
        <DialogContent
          className="max-w-sm cursor-pointer gap-3 overflow-hidden p-3 sm:max-w-md"
          showCloseButton={false}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            closePhoto();
          }}
          onPointerDownOutside={(e) => {
            // Close on outside click, then block the same gesture from opening the guest sheet.
            e.preventDefault();
            closePhoto();
          }}
          onInteractOutside={(e) => {
            e.preventDefault();
            closePhoto();
          }}
        >
          <DialogHeader className="space-y-1 px-1 pt-1 text-left">
            <DialogTitle className="truncate text-base">{name}</DialogTitle>
            {refCode ? (
              <DialogDescription className="font-mono text-xs">{refCode}</DialogDescription>
            ) : (
              <DialogDescription className="sr-only">{name}</DialogDescription>
            )}
          </DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={name}
            className="mx-auto max-h-[70vh] w-full rounded-md object-contain bg-muted"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ------------------------------ Delta badge ----------------------------- */

export function DeltaBadge({
  delta,
  deltaPct,
  invertGood = false,
  showPct = true,
}: {
  delta: number | null;
  deltaPct: number | null;
  invertGood?: boolean;
  showPct?: boolean;
}) {
  const { t } = useT();
  if (delta === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Minus className="size-3" /> {t("overview.delta.noData")}
      </span>
    );
  }
  const isFlat = delta === 0;
  const good = invertGood ? delta < 0 : delta > 0;
  const color = isFlat
    ? "text-muted-foreground bg-muted"
    : good
      ? "text-[var(--good)] bg-[var(--good)]/10"
      : "text-[var(--bad)] bg-[var(--bad)]/10";
  const Icon = isFlat ? Minus : good ? TrendingUp : TrendingDown;
  const label = isFlat
    ? t("overview.delta.flat")
    : `${delta > 0 ? "+" : ""}${delta}${showPct && deltaPct !== null ? ` · ${deltaPct > 0 ? "+" : ""}${deltaPct}%` : ""}`;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", color)}>
      <Icon className="size-3" />
      {label}
    </span>
  );
}

/* -------------------------------- KPI card ------------------------------- */

export function KpiCard({
  label,
  value,
  sub,
  delta,
  deltaPct,
  invertGood,
  onClick,
  accent,
  inlineMeta,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  delta?: number | null;
  deltaPct?: number | null;
  invertGood?: boolean;
  onClick?: () => void;
  accent?: boolean;
  /** Place the share or comparison on the number’s row, after the number. */
  inlineMeta?: boolean;
}) {
  const Comp = onClick ? "button" : "div";
  const meta = (
    <>
      {sub ? <span className="text-xs font-normal text-muted-foreground">{sub}</span> : null}
      {delta !== undefined && deltaPct !== undefined ? (
        <DeltaBadge delta={delta} deltaPct={deltaPct} invertGood={invertGood} />
      ) : null}
    </>
  );
  return (
    <Comp
      onClick={onClick}
      className={cn(
        "group relative flex w-full flex-col gap-1.5 rounded-xl border border-border/70 bg-card p-4 text-left transition",
        onClick && "hover:border-border hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {accent ? (
        <span className="absolute left-0 top-4 h-8 w-1 rounded-r-full bg-[var(--brand)]" />
      ) : null}
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {inlineMeta ? (
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-2xl font-semibold tracking-tight tabular-nums">{value}</span>
          {meta}
        </span>
      ) : (
        <>
          <span className="text-2xl font-semibold tracking-tight tabular-nums">{value}</span>
          {sub ? <span className="text-xs text-muted-foreground">{sub}</span> : null}
          {delta !== undefined && deltaPct !== undefined ? (
            <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <DeltaBadge delta={delta} deltaPct={deltaPct} invertGood={invertGood} />
            </span>
          ) : null}
        </>
      )}
    </Comp>
  );
}

/* ------------------------------- Chart card ------------------------------ */

export function ChartCard({
  title,
  subtitle,
  children,
  action,
  className,
  dense,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  /** Tighter header and body for the small overview charts. */
  dense?: boolean;
}) {
  return (
    <Card className={cn("gap-0 p-0", dense && "h-full", className)}>
      <div className={cn(
        "flex shrink-0 items-center justify-between gap-3 border-b border-border/60",
        dense ? "min-h-10 px-3 py-2" : "px-4 py-3",
      )}>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold leading-tight">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      <div className={dense ? "flex min-h-0 flex-1 flex-col overflow-y-auto p-2" : "p-4"}>{children}</div>
    </Card>
  );
}

/* ----------------------------- State views ------------------------------ */

/** Clear “still working” panel so a slow Vision export does not look broken. */
export function DashboardLoading({
  title,
  hint,
  className,
}: {
  title?: string;
  hint?: string;
  className?: string;
}) {
  const { t } = useT();
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-border/70 bg-card/80 px-6 py-10 text-center shadow-sm",
        className,
      )}
    >
      <Loader2 className="size-8 animate-spin text-[var(--brand)]" aria-hidden />
      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-foreground">{title ?? t("misc.loading")}</p>
        {hint ? (
          <p className="max-w-md text-xs leading-relaxed text-muted-foreground">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}

export function StateView({
  kind,
  message,
  action,
}: {
  kind: "loading" | "empty" | "error";
  message?: string;
  action?: React.ReactNode;
}) {
  const { t } = useT();
  if (kind === "loading") {
    return (
      <div className="flex items-center justify-center gap-3 py-12 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-[var(--brand)]" aria-hidden />
        {message ?? t("misc.loading")}
      </div>
    );
  }
  if (kind === "error") {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
        <AlertTriangle className="size-6 text-[var(--bad)]" />
        <p className="text-sm font-medium">{message ?? t("misc.error")}</p>
        {action}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <Inbox className="size-6 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{message ?? t("misc.empty")}</p>
      {action}
    </div>
  );
}

export function ChartSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-[220px] w-full rounded-lg", className)} />;
}

/* ------------------------------ Insight chip ---------------------------- */

export function InsightChip({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "positive" | "info";
  children: React.ReactNode;
}) {
  const color =
    tone === "positive"
      ? "text-[var(--good)] bg-[var(--good)]/10"
      : tone === "info"
        ? "text-[var(--info)] bg-[var(--info)]/10"
        : "text-muted-foreground bg-muted";
  return (
    <span className={cn("inline-flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-xs leading-relaxed", color)}>
      {children}
    </span>
  );
}

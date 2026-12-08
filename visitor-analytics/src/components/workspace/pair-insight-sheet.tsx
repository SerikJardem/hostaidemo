"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Users2,
  Clock3,
  CalendarDays,
  ShieldAlert,
  Link2,
  TrendingUp,
} from "lucide-react";
import { useWorkspace } from "@/store/workspace";
import { useResolvedRange } from "@/lib/use-range";
import { fetchPairInsight, qk } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/date";
import { GuestAvatar, StateView } from "./shared";
import { cn } from "@/lib/utils";
import type { EdgeStrength, CohortType } from "@/lib/types";
import { useT } from "@/lib/i18n/use-t";
import { useI18n } from "@/lib/i18n/store";

export function PairInsightSheet() {
  const { t } = useT();
  const locale = useI18n((s) => s.locale);
  const { selectedPair, pairOpen, closePair, openGuest, venueId } = useWorkspace();
  const { from, to } = useResolvedRange();
  const enabled = !!selectedPair && pairOpen && !!venueId && !!from && !!to;

  const { data, isLoading, isError } = useQuery({
    queryKey: selectedPair && venueId ? qk.pair(venueId, from, to, selectedPair.a, selectedPair.b, locale) : ["pair", "empty"],
    queryFn: () => fetchPairInsight(venueId!, { from, to }, selectedPair!.a, selectedPair!.b, locale),
    enabled,
  });

  return (
    <Sheet open={pairOpen} onOpenChange={(o) => !o && closePair()}>
      <SheetContent
        side="right"
        className="flex h-dvh max-h-dvh w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
      >
        <SheetHeader className="shrink-0 border-b border-border/60 px-5 pt-5 pb-4 pr-12">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Link2 className="size-4 text-[var(--brand)]" />
            {t("social.pairInsight.title")}
          </SheetTitle>
          <SheetDescription>{t("social.pairInsight.subtitle")}</SheetDescription>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          <div className="px-5 py-4">
            {isLoading ? <PairSkeleton /> : null}
            {!isLoading && isError ? (
              <StateView kind="error" message={t("misc.error")} />
            ) : null}
            {!isLoading && !isError && data ? (
              <div className="space-y-5">
                {/* Pair heads */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <PairHead
                    name={data.a.name}
                    refCode={data.a.refCode}
                    photoUrl={data.a.photoUrl}
                    visits={data.a.totalVisitCount}
                    visitsLabel={t("social.pairInsight.visitsTotal")}
                    onClick={() => openGuest(data.a.id)}
                  />
                  <div className="flex flex-col items-center text-muted-foreground">
                    <Users2 className="size-4" />
                  </div>
                  <PairHead
                    name={data.b.name}
                    refCode={data.b.refCode}
                    photoUrl={data.b.photoUrl}
                    visits={data.b.totalVisitCount}
                    visitsLabel={t("social.pairInsight.visitsTotal")}
                    onClick={() => openGuest(data.b.id)}
                    align="right"
                  />
                </div>

                {/* Strength + cohort */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <StrengthBadge strength={data.strength} />
                  {data.cohort !== "unclassified" ? (
                    <CohortBadge cohort={data.cohort} />
                  ) : null}
                </div>

                {/* Key metrics */}
                <div className="grid grid-cols-2 gap-2">
                  <PairMetric icon={CalendarDays} label={t("social.pairInsight.metrics.sharedDates")} value={data.sharedDates} />
                  <PairMetric icon={Clock3} label={t("social.pairInsight.metrics.medianDiff")} value={`${data.medianMinutes} ${t("social.pairs.min")}`} />
                </div>

                {data.topWeekdays.length > 0 ? (
                  <section className="space-y-1.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {t("social.pairInsight.commonWeekdays")}
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {data.topWeekdays.map((w) => (
                        <Badge key={w} variant="outline" className="font-medium">
                          {w}
                        </Badge>
                      ))}
                    </div>
                  </section>
                ) : null}

                {data.baselineRatio !== null ? (
                  <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <TrendingUp className="mt-0.5 size-3.5 shrink-0 text-[var(--info)]" />
                    {t("social.pairInsight.baseline", { ratio: data.baselineRatio.toFixed(1) })}
                  </p>
                ) : null}

                {/* Explanation */}
                <section className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5">
                  <p className="text-sm leading-relaxed">{data.explanation}</p>
                </section>

                {/* Cohort hypothesis */}
                {data.cohort !== "unclassified" ? (
                  <section className="space-y-1.5">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <Users2 className="size-3.5" /> {t("social.pairInsight.cohortHypothesis")}
                    </h4>
                    <div className="rounded-lg border border-border/60 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <CohortBadge cohort={data.cohort} />
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-foreground/80">{data.cohortReason}</p>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                        {t("social.pairInsight.cohortCaveat")}
                      </p>
                    </div>
                  </section>
                ) : null}

                {/* Matching dates */}
                {data.matchingDates.length > 0 ? (
                  <section className="space-y-2">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <CalendarDays className="size-3.5" /> {t("social.pairInsight.matchingDates")}
                    </h4>
                    <div className="max-h-48 space-y-1 overflow-y-auto scroll-thin pr-1">
                      {data.matchingDates.map((m, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between rounded-md border border-border/40 px-2.5 py-1.5 text-sm"
                        >
                          <span className="text-muted-foreground">{formatDate(m.date, locale)}</span>
                          <span className="flex items-center gap-1.5 tabular-nums">
                            <span>{formatTime(m.aTime)}</span>
                            <span className="text-muted-foreground">/</span>
                            <span>{formatTime(m.bTime)}</span>
                            <Badge variant="outline" className="ml-1 font-mono text-[10px]">
                              Δ{m.diffMinutes}{t("social.pairs.min")}
                            </Badge>
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}

                {/* Caveat */}
                <section className="flex items-start gap-2 rounded-lg border border-[var(--warn)]/30 bg-[var(--warn)]/10 px-3 py-2.5">
                  <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[var(--warn)]" />
                  <p className="text-xs leading-relaxed text-foreground/80">{data.caveat}</p>
                </section>
              </div>
            ) : null}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

function PairHead({
  name,
  refCode,
  photoUrl,
  visits,
  visitsLabel,
  onClick,
  align = "left",
}: {
  name: string;
  refCode: string;
  photoUrl: string | null;
  visits: number;
  visitsLabel: string;
  onClick: () => void;
  align?: "left" | "right";
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1.5 rounded-lg border border-transparent p-2 text-center transition hover:border-border hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        align === "right" ? "items-center" : "items-center",
      )}
    >
      <GuestAvatar name={name} photoUrl={photoUrl} refCode={refCode} className="size-12" />
      <span className="max-w-full truncate text-sm font-medium leading-tight">{name}</span>
      <span className="font-mono text-[10px] text-muted-foreground">{refCode}</span>
      <span className="text-[10px] text-muted-foreground">{visits} {visitsLabel}</span>
    </button>
  );
}

function StrengthBadge({ strength }: { strength: EdgeStrength }) {
  const { t } = useT();
  return strength === "strong" ? (
    <Badge className="bg-[var(--brand)] text-[var(--brand-foreground)]">
      {t("social.pairInsight.strong")}
    </Badge>
  ) : (
    <Badge className="bg-[var(--warn)]/15 text-[var(--warn)]">{t("social.pairInsight.preliminary")}</Badge>
  );
}

const COHORT_BADGE: Record<Exclude<CohortType, "unclassified">, { key: string; color: string }> = {
  colleagues: { key: "social.cohorts.colleagues", color: "#0d9488" },
  friends: { key: "social.cohorts.friends", color: "#7c3aed" },
  family: { key: "social.cohorts.family", color: "#d97706" },
};

function CohortBadge({ cohort }: { cohort: CohortType }) {
  const { t } = useT();
  if (cohort === "unclassified") return null;
  const m = COHORT_BADGE[cohort as Exclude<CohortType, "unclassified">];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{ color: m.color, backgroundColor: `${m.color}1a` }}
    >
      {t(m.key)}
    </span>
  );
}

function PairMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock3;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card px-3 py-2">
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Icon className="size-3" />
        {label}
      </div>
      <div className="mt-0.5 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function PairSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="size-4" />
        <Skeleton className="h-24 w-full" />
      </div>
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Info } from "lucide-react";
import { useResolvedRange } from "@/lib/use-range";
import { fetchGuests, fetchOverview, fetchSocial, fetchTopVisitors, qk } from "@/lib/api";
import { KpiCard, ChartCard, StateView, ChartSkeleton, DeltaBadge, DashboardLoading } from "../shared";
import { NewReturningChart } from "./new-returning-chart";
import { FrequencyChart } from "./frequency-chart";
import { GenderChart } from "./gender-chart";
import { AgeGroupsChart } from "./age-groups-chart";
import { TopVisitorsPanel } from "./top-visitors-panel";
import { ChurnRiskPanel } from "./churn-risk-panel";
import { TrafficLayersChart } from "./traffic-layers";
import { VisitorFlowSankeyChart } from "./visitor-flow-sankey";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/store/workspace";
import { useT } from "@/lib/i18n/use-t";
import { useI18n } from "@/lib/i18n/store";
import type { MetricDelta } from "@/lib/types";

/** Coerce API metric (object or bare number) into MetricDelta for KPI badges. */
function asMetric(value: MetricDelta | number | null | undefined): MetricDelta {
  if (value && typeof value === "object" && "current" in value) {
    return {
      current: Number(value.current) || 0,
      previous: value.previous == null ? null : Number(value.previous),
      delta: value.delta == null ? null : Number(value.delta),
      deltaPct: value.deltaPct == null ? null : Number(value.deltaPct),
    };
  }
  const n = Number(value) || 0;
  return { current: n, previous: null, delta: null, deltaPct: null };
}

export function OverviewPage() {
  const { t } = useT();
  const locale = useI18n((s) => s.locale);
  const { venueId, from, to } = useResolvedRange();
  const setPage = useWorkspace((s) => s.setPage);
  const qc = useQueryClient();
  const [granularity, setGranularity] = React.useState<"hour" | "day" | "week" | "auto">("auto");
  const granParam = granularity === "auto" ? undefined : granularity;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: venueId ? qk.overview(venueId, from, to, locale, granParam) : ["overview", "empty"],
    queryFn: () => fetchOverview(venueId!, { from, to }, locale, granParam),
    enabled: !!venueId && !!from && !!to,
    staleTime: 60_000,
  });

  // Overview is light (KPIs + charts + 16 avatars). Prefetch heavier tabs once it lands.
  React.useEffect(() => {
    if (!data || !venueId || !from || !to) return;
    const range = { from, to };
    void qc.prefetchQuery({
      queryKey: qk.topVisitors(venueId, from, to, locale, 10),
      queryFn: () => fetchTopVisitors(venueId, range, locale, 10),
      staleTime: 60_000,
    });
    const warmTabs = () => {
      void qc.prefetchQuery({
        queryKey: qk.guests(venueId, from, to, "", "visits_desc", "all", 1, locale),
        queryFn: () =>
          fetchGuests({
            venueId,
            range,
            sort: "visits_desc",
            filter: "all",
            page: 1,
            locale,
          }),
        staleTime: 60_000,
      });
      void qc.prefetchQuery({
        queryKey: qk.social(venueId, from, to, locale),
        queryFn: () => fetchSocial(venueId, range, locale),
        staleTime: 60_000,
      });
    };
    const ric = typeof window !== "undefined" ? window.requestIdleCallback : undefined;
    if (ric) {
      const id = ric(warmTabs, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warmTabs, 400);
    return () => window.clearTimeout(timer);
  }, [data, venueId, from, to, locale, qc]);

  if (isError && !data) {
    return (
      <StateView kind="error" message={t("misc.error")} action={
        <button onClick={() => refetch()} className="text-sm font-medium text-[var(--brand)] underline-offset-2 hover:underline">
          {t("guests.retry")}
        </button>
      } />
    );
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t("overview.title")}</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("overview.subtitle")}</p>
        </div>
        <DashboardLoading
          title={t("misc.loadingOverview")}
          hint={t("misc.loadingOverviewHint")}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <ChartSkeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid gap-3 lg:grid-cols-2" aria-hidden>
          <div className="grid gap-3 sm:grid-cols-2">
            <ChartSkeleton />
            <ChartSkeleton />
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ChartSkeleton className="min-h-[280px]" />
            <ChartSkeleton className="min-h-[280px]" />
          </div>
        </div>
      </div>
    );
  }

  const u = asMetric(data.uniqueGuests);
  const tv = asMetric(data.totalVisits);
  const split = data.newVsReturning;

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{t("overview.title")}</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">{t("overview.subtitle")}</p>
      </div>
      {data.emptyReason === "unmapped" ? (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--warn)]/30 bg-[var(--warn)]/10 px-3 py-2 text-xs text-foreground/80">
          <Info className="size-3.5 text-[var(--warn)]" />
          {t("overview.emptyUnmapped")}
        </div>
      ) : null}
      {data.emptyReason === "no_visits" ? (
        <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-xs text-foreground/80">
          <Info className="size-3.5 text-muted-foreground" />
          {t("overview.emptyNoVisits")}
        </div>
      ) : null}

      {/* KPI row — unique/total include vs previous equal-length period (7d→7d, 30d→30d). */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiPopover
          label={t("overview.kpi.uniqueGuests")}
          value={u.current}
          delta={u.delta}
          deltaPct={u.deltaPct}
          accent
          explanation={t("overview.kpi.uniqueGuestsExp")}
        />
        <KpiPopover
          label={t("overview.kpi.totalVisits")}
          value={tv.current}
          delta={tv.delta}
          deltaPct={tv.deltaPct}
          explanation={t("overview.kpi.totalVisitsExp")}
        />
        <KpiPopover
          label={t("overview.kpi.newGuests")}
          value={split.newGuests}
          sub={split.total ? `${Math.round(split.newShare * 100)}%` : undefined}
          explanation={t("overview.kpi.newGuestsExp")}
        />
        <KpiPopover
          label={t("overview.kpi.returningGuests")}
          value={split.returningGuests}
          sub={split.total ? `${Math.round(split.returningShare * 100)}%` : undefined}
          explanation={t("overview.kpi.returningGuestsExp")}
        />
        <KpiPopover
          label={t("overview.kpi.churnRisk")}
          value={`${data.churnRisk?.pct ?? 0}%`}
          sub={
            data.churnRisk?.withCadence
              ? `${data.churnRisk.atRisk}/${data.churnRisk.withCadence}`
              : undefined
          }
          explanation={t("overview.kpi.churnRiskExp")}
        />
      </div>

      {!data.hasComparison ? (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--warn)]/30 bg-[var(--warn)]/10 px-3 py-2 text-xs text-foreground/80">
          <Info className="size-3.5 text-[var(--warn)]" />
          {t("overview.noComparison")}
        </div>
      ) : null}

      {/* Left charts match the top-10 list. Churn fills that same height beside it. */}
      <div className="grid items-stretch gap-3 lg:grid-cols-2">
        <div className="relative min-h-0">
          <div className={cn(
            "grid grid-cols-1 gap-3 sm:grid-cols-2",
            data.hasDemographics && "sm:grid-rows-2",
            "lg:absolute lg:inset-0",
          )}>
            <ChartCard title={t("overview.charts.newReturningTitle")} dense className="min-h-0 lg:h-full">
              <NewReturningChart current={split} previous={data.newVsReturningPrev} />
            </ChartCard>
            <ChartCard title={t("overview.charts.frequencyTitle")} dense className="min-h-0 lg:h-full">
              <FrequencyChart buckets={data.frequency} />
            </ChartCard>
            {data.hasDemographics ? (
              <ChartCard title={t("overview.charts.genderTitle")} dense className="min-h-0 lg:h-full">
                <GenderChart demographics={data.demographics} />
              </ChartCard>
            ) : null}
            {data.hasDemographics ? (
              <ChartCard title={t("overview.charts.ageTitle")} dense className="min-h-0 lg:h-full">
                <AgeGroupsChart demographics={data.demographics} />
              </ChartCard>
            ) : null}
          </div>
        </div>
        <div className="grid min-h-0 grid-cols-1 items-stretch gap-3 sm:grid-cols-2">
          <TopVisitorsPanel />
          <ChurnRiskPanel />
        </div>
      </div>

      {/* Sankey: segment → time → loyalty */}
      <ChartCard
        title={t("overview.charts.sankey.title")}
        subtitle={t("overview.charts.sankey.subtitle")}
      >
        <VisitorFlowSankeyChart flow={data.visitorFlow} />
      </ChartCard>

      {/* Trend */}
      <ChartCard
        title={t("overview.charts.trendTitle")}
        subtitle={
          data.trendGranularity === "hour" ? t("overview.charts.trendSubHour")
          : data.trendGranularity === "week" ? t("overview.charts.trendSubWeek")
          : t("overview.charts.trendSubDay")
        }
        action={
          <div className="flex items-center gap-2">
            <GranularityToggle value={granularity} onChange={setGranularity} />
            <button
              onClick={() => setPage("guests")}
              className="text-xs font-medium text-[var(--brand)] hover:underline"
            >
              {t("overview.charts.toGuests")}
            </button>
          </div>
        }
      >
        <TrafficLayersChart
          venueId={venueId!}
          from={from}
          to={to}
          points={data.trend}
          granularity={data.trendGranularity}
        />
      </ChartCard>
    </div>
  );
}

function GranularityToggle({
  value,
  onChange,
}: {
  value: "hour" | "day" | "week" | "auto";
  onChange: (v: "hour" | "day" | "week" | "auto") => void;
}) {
  const { t } = useT();
  const opts: { v: "hour" | "day" | "week" | "auto"; key: string }[] = [
    { v: "auto", key: "overview.charts.granAuto" },
    { v: "hour", key: "overview.charts.granHour" },
    { v: "day", key: "overview.charts.granDay" },
    { v: "week", key: "overview.charts.granWeek" },
  ];
  return (
    <div className="flex items-center rounded-lg border border-border/70 bg-background p-0.5">
      {opts.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          aria-pressed={value === o.v}
          className={`inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-medium transition ${
            value === o.v
              ? "bg-[var(--brand)] text-[var(--brand-foreground)]"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {t(o.key)}
        </button>
      ))}
    </div>
  );
}

function KpiPopover({
  label,
  value,
  sub,
  delta,
  deltaPct,
  explanation,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  delta?: number | null;
  deltaPct?: number | null;
  explanation: string;
  accent?: boolean;
}) {
  const { t } = useT();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <div className="w-full">
          <KpiCard
            label={label}
            value={value}
            sub={sub}
            delta={delta}
            deltaPct={deltaPct}
            accent={accent}
            inlineMeta
            onClick={() => {}}
          />
        </div>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="start">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Info className="size-3" />
            {label}
          </div>
          <p className="text-xs leading-relaxed text-foreground/80">{explanation}</p>
          {delta !== undefined && deltaPct !== undefined ? (
            <div className="flex items-center justify-between border-t border-border/60 pt-2">
              <span className="text-xs text-muted-foreground">{t("overview.delta.vsPrev")}</span>
              <DeltaBadge delta={delta} deltaPct={deltaPct} />
            </div>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

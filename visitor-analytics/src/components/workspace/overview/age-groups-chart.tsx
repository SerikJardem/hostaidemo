"use client";

import * as React from "react";
import { BarChart, Bar, XAxis, YAxis, LabelList } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { useT } from "@/lib/i18n/use-t";
import type { Demographics } from "@/lib/types";
import { OVERVIEW_COLORS, formatCount, formatShare } from "@/lib/overview-colors";
import { LegendSwatch } from "./chart-legend-pill";

type AgeRow = {
  range: string;
  male: number;
  female: number;
  unknown: number;
  total: number;
};

export function AgeGroupsChart({ demographics }: { demographics: Demographics }) {
  const { t } = useT();
  const chartConfig: ChartConfig = {
    male: { label: t("overview.charts.male"), color: OVERVIEW_COLORS.male },
    female: { label: t("overview.charts.female"), color: OVERVIEW_COLORS.female },
    unknown: { label: t("overview.charts.unknown"), color: OVERVIEW_COLORS.unknown },
  };
  const data: AgeRow[] = demographics.ageGroups.map((a) => ({
    range: a.range,
    male: a.male,
    female: a.female,
    unknown: a.unknown ?? Math.max(0, a.total - a.male - a.female),
    total: a.total,
  }));
  const totalVisitors = data.reduce((s, a) => s + a.total, 0);
  const hasUnknown = data.some((d) => d.unknown > 0);

  if (totalVisitors === 0) {
    return <div className="py-10 text-center text-sm text-muted-foreground">{t("overview.charts.noAgeData")}</div>;
  }

  const totalLabel = (
    <LabelList
      dataKey="total"
      position="top"
      content={(props) => {
        const x = Number(props.x ?? 0);
        const y = Number(props.y ?? 0);
        const width = Number(props.width ?? 0);
        const row = data[props.index ?? 0];
        if (!row?.total) return null;
        return (
          <text
            x={x + width / 2}
            y={y - 4}
            textAnchor="middle"
            fill="var(--foreground)"
            fontSize={10}
            fontWeight={600}
          >
            {`${formatCount(row.total)} (${formatShare(row.total, totalVisitors)})`}
          </text>
        );
      }}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative min-h-[4.5rem] flex-1">
      <ChartContainer config={chartConfig} className="absolute inset-0 aspect-auto h-full w-full">
        <BarChart data={data} margin={{ left: 16, right: 16, top: 20, bottom: 0 }}>
          <XAxis
            dataKey="range"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          />
          <YAxis hide allowDecimals={false} />
          <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<AgeTooltipContent />} />
          <Bar
            dataKey="male"
            stackId="age"
            fill="var(--color-male)"
            maxBarSize={40}
            isAnimationActive={false}
            radius={[0, 0, 4, 4]}
          />
          <Bar
            dataKey="female"
            stackId="age"
            fill="var(--color-female)"
            maxBarSize={40}
            isAnimationActive={false}
            radius={hasUnknown ? 0 : [4, 4, 0, 0]}
          >
            {!hasUnknown ? totalLabel : null}
          </Bar>
          {hasUnknown ? (
            <Bar
              dataKey="unknown"
              stackId="age"
              fill="var(--color-unknown)"
              maxBarSize={40}
              isAnimationActive={false}
              radius={[4, 4, 0, 0]}
            >
              {totalLabel}
            </Bar>
          ) : null}
        </BarChart>
      </ChartContainer>
      </div>

      <div className="flex shrink-0 flex-col gap-1 pt-1">
      <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <LegendSwatch color={OVERVIEW_COLORS.male} />
          {t("overview.charts.male")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <LegendSwatch color={OVERVIEW_COLORS.female} />
          {t("overview.charts.female")}
        </span>
        {hasUnknown ? (
          <span className="inline-flex items-center gap-1.5">
            <LegendSwatch color={OVERVIEW_COLORS.unknown} />
            {t("overview.charts.unknown")}
          </span>
        ) : null}
      </div>
      {demographics.ageCoverage < 0.995 ? (
        <p className="text-center text-[11px] leading-snug text-muted-foreground">
          {t("overview.charts.ageCoverage").replace(
            "{pct}",
            String(Math.round(demographics.ageCoverage * 100)),
          )}
        </p>
      ) : null}
      </div>
    </div>
  );
}

function AgeTooltipContent(props: {
  active?: boolean;
  payload?: Array<{ payload: AgeRow }>;
}) {
  const { t } = useT();
  if (!props.active || !props.payload?.length) return null;
  const d = props.payload[0].payload;
  return (
    <div className="rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <div className="font-semibold">{d.range}</div>
      <div className="mt-0.5 flex items-center gap-1.5">
        <LegendSwatch color={OVERVIEW_COLORS.male} />
        {t("overview.charts.male")}: <b className="tabular-nums">{formatCount(d.male)}</b>
      </div>
      <div className="flex items-center gap-1.5">
        <LegendSwatch color={OVERVIEW_COLORS.female} />
        {t("overview.charts.female")}: <b className="tabular-nums">{formatCount(d.female)}</b>
      </div>
      {d.unknown > 0 ? (
        <div className="flex items-center gap-1.5">
          <LegendSwatch color={OVERVIEW_COLORS.unknown} />
          {t("overview.charts.unknown")}: <b className="tabular-nums">{formatCount(d.unknown)}</b>
        </div>
      ) : null}
      <div className="mt-0.5 border-t border-border/50 pt-0.5 text-muted-foreground">
        {t("overview.charts.visitors")}: <b className="tabular-nums text-foreground">{formatCount(d.total)}</b>
      </div>
    </div>
  );
}

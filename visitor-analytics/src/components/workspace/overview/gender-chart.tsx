"use client";

import * as React from "react";
import { PieChart, Pie, Cell } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useT } from "@/lib/i18n/use-t";
import type { Demographics } from "@/lib/types";
import { OVERVIEW_COLORS, formatCount, formatShare } from "@/lib/overview-colors";
import { ChartLegendPill, LegendSwatch } from "./chart-legend-pill";

type GenderKey = "male" | "female" | "unknown";

export function GenderChart({ demographics }: { demographics: Demographics }) {
  const { t } = useT();
  const g = demographics.gender;
  const labels: Record<GenderKey, string> = {
    male: t("overview.charts.male"),
    female: t("overview.charts.female"),
    unknown: t("overview.charts.unknown"),
  };
  const chartConfig: ChartConfig = {
    male: { label: labels.male, color: OVERVIEW_COLORS.male },
    female: { label: labels.female, color: OVERVIEW_COLORS.female },
    unknown: { label: labels.unknown, color: OVERVIEW_COLORS.unknown },
  };
  const data: Array<{ key: GenderKey; value: number; label: string }> = [
    { key: "male", value: g.male, label: labels.male },
    { key: "female", value: g.female, label: labels.female },
    ...(g.unknown > 0 ? [{ key: "unknown" as const, value: g.unknown, label: labels.unknown }] : []),
  ];
  const total = g.total || 1;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mx-auto h-24 w-24 shrink-0">
      <ChartContainer config={chartConfig} className="aspect-square h-full w-full">
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent nameKey="key" />} />
          <Pie
            data={data}
            dataKey="value"
            nameKey="key"
            innerRadius={22}
            outerRadius={34}
            stroke="var(--card)"
            strokeWidth={2}
            paddingAngle={total ? 2 : 0}
          >
            {data.map((d) => (
              <Cell key={d.key} fill={`var(--color-${d.key})`} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      </div>

      <div className="mt-auto flex flex-col gap-1.5 pt-2">
        <div className="grid gap-1">
          {data.map((d) => (
            <ChartLegendPill
              key={d.key}
              className="py-1 pl-2 pr-2"
              color={OVERVIEW_COLORS[d.key]}
              label={d.label}
              count={d.value}
              share={formatShare(d.value, total)}
            >
              <GenderPop label={d.label} color={OVERVIEW_COLORS[d.key]} value={d.value} share={formatShare(d.value, total)} />
            </ChartLegendPill>
          ))}
        </div>
      </div>
    </div>
  );
}

function GenderPop({
  label,
  color,
  value,
  share,
}: {
  label: string;
  color: string;
  value: number;
  share: string;
}) {
  const { t } = useT();
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <LegendSwatch color={color} />
        {label}
      </div>
      <div className="text-lg font-semibold tabular-nums">
        {formatCount(value)} {t("overview.charts.visitors")}
      </div>
      <p className="text-xs leading-relaxed text-foreground/70">
        {t("overview.charts.shareOfAll")}: {share}.
      </p>
    </div>
  );
}

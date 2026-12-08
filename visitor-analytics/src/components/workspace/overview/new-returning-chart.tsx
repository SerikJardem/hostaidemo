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
import type { NewReturningSplit } from "@/lib/types";
import { OVERVIEW_COLORS, formatCount, formatShare } from "@/lib/overview-colors";
import { ChartLegendPill, LegendSwatch } from "./chart-legend-pill";

export function NewReturningChart({
  current,
  previous,
}: {
  current: NewReturningSplit;
  previous: { newGuests: number; returningGuests: number } | null;
}) {
  const { t } = useT();
  const cfg: ChartConfig = {
    new: { label: t("overview.charts.newLegend"), color: OVERVIEW_COLORS.oneTime },
    returning: { label: t("overview.charts.returningLegend"), color: OVERVIEW_COLORS.repeat },
  };
  const data = [
    { key: "new", value: current.newGuests, label: t("overview.charts.newLegend") },
    { key: "returning", value: current.returningGuests, label: t("overview.charts.returningLegend") },
  ];
  const total = current.total;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mx-auto h-24 w-24 shrink-0">
      <ChartContainer config={cfg} className="aspect-square h-full w-full">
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

      <div className="mt-auto grid gap-1 pt-2">
        <LegendItem
          color={OVERVIEW_COLORS.oneTime}
          label={t("overview.charts.newLegend")}
          value={current.newGuests}
          total={total}
          prev={previous?.newGuests}
          explanation={t("overview.charts.newExplanation")}
          prevLabel={t("overview.charts.prevPeriod")}
        />
        <LegendItem
          color={OVERVIEW_COLORS.repeat}
          label={t("overview.charts.returningLegend")}
          value={current.returningGuests}
          total={total}
          prev={previous?.returningGuests}
          explanation={t("overview.charts.returningExplanation")}
          prevLabel={t("overview.charts.prevPeriod")}
        />
      </div>
    </div>
  );
}

function LegendItem({
  color,
  label,
  value,
  total,
  prev,
  explanation,
  prevLabel,
}: {
  color: string;
  label: string;
  value: number;
  total: number;
  prev?: number;
  explanation: string;
  prevLabel: string;
}) {
  const diff = prev !== undefined ? value - prev : null;
  return (
    <ChartLegendPill className="py-1 pl-2 pr-2" color={color} label={label} count={value} share={formatShare(value, total)}>
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <LegendSwatch color={color} />
          {label}
        </div>
        <p className="text-xs leading-relaxed text-foreground/80">{explanation}</p>
        {diff !== null && prev !== undefined ? (
          <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-1.5">
            <span className="text-xs text-muted-foreground">{prevLabel}</span>
            <span className="text-xs font-medium tabular-nums">
              {formatCount(prev)} {diff !== 0 ? `(${diff > 0 ? "+" : ""}${formatCount(diff)})` : ""}
            </span>
          </div>
        ) : null}
      </div>
    </ChartLegendPill>
  );
}

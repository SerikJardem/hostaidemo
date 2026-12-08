"use client";

import * as React from "react";
import { BarChart, Bar, XAxis, YAxis, Cell, LabelList } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { useT } from "@/lib/i18n/use-t";
import type { FrequencyBucket } from "@/lib/types";
import { OVERVIEW_COLORS, formatCount, formatShare, frequencyColor } from "@/lib/overview-colors";
import { ChartLegendPill, LegendSwatch } from "./chart-legend-pill";

export function FrequencyChart({ buckets }: { buckets: FrequencyBucket[] }) {
  const { t } = useT();
  const chartConfig: ChartConfig = {
    count: { label: t("overview.charts.guests"), color: OVERVIEW_COLORS.repeat },
  };
  const data = buckets.map((b) => ({
    label: b.label,
    tick: b.bucket === "4+" ? "4+" : b.bucket,
    count: b.count,
    bucket: b.bucket,
  }));
  const totalGuests = data.reduce((s, d) => s + d.count, 0);

  if (totalGuests === 0) {
    return <div className="py-10 text-center text-sm text-muted-foreground">{t("overview.charts.guests")}</div>;
  }

  const explanationFor = (bucket: string) =>
    bucket === "1" ? t("overview.charts.freq1Exp")
    : bucket === "2-3" ? t("overview.charts.freq23Exp")
    : t("overview.charts.freq4plusExp");

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ChartContainer config={chartConfig} className="aspect-auto h-20 w-full shrink-0">
        <BarChart data={data} layout="vertical" margin={{ left: 4, right: 36, top: 2, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="tick"
            tickLine={false}
            axisLine={false}
            width={36}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
          />
          <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent nameKey="count" />} />
          <Bar dataKey="count" radius={[4, 4, 4, 4]} barSize={16} minPointSize={4}>
            {data.map((d) => (
              <Cell key={d.bucket} fill={frequencyColor(d.bucket)} />
            ))}
            <LabelList
              dataKey="count"
              position="right"
              formatter={(v: number) => formatCount(v)}
              className="fill-foreground"
              style={{ fontSize: 12, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ChartContainer>

      <div className="mt-auto grid gap-1 pt-2">
        {data.map((d) => {
          const color = frequencyColor(d.bucket);
          return (
            <ChartLegendPill
              key={d.bucket}
              className="py-1 pl-2 pr-2"
              color={color}
              label={d.label}
              count={d.count}
              share={formatShare(d.count, totalGuests)}
              showCount={false}
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <LegendSwatch color={color} />
                  {d.label}
                </div>
                <div className="text-lg font-semibold tabular-nums">
                  {formatCount(d.count)} {t("overview.charts.guests")}
                </div>
                <p className="text-xs leading-relaxed text-foreground/80">{explanationFor(d.bucket)}</p>
              </div>
            </ChartLegendPill>
          );
        })}
      </div>
    </div>
  );
}

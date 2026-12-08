"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Plot } from "@/components/workspace/plot";
import { useT } from "@/lib/i18n/use-t";
import type { VisitorFlowSankey } from "@/lib/types";
import { StateView } from "../shared";

const COL_COLORS = {
  0: "#4b5563", // segment — slate
  1: "#0d9488", // time — teal
  2: "#d97706", // loyalty — amber
} as const;

const LINK_COLOR = "rgba(107, 114, 128, 0.35)";
const LINK_COLOR_DARK = "rgba(156, 163, 175, 0.35)";

export function VisitorFlowSankeyChart({ flow }: { flow: VisitorFlowSankey }) {
  const { t } = useT();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const figure = React.useMemo(() => {
    if (!flow.nodes.length || !flow.links.length) return null;

    const indexById = new Map(flow.nodes.map((n, i) => [n.id, i]));
    const labels = flow.nodes.map((n) => n.label);
    const colors = flow.nodes.map((n) => COL_COLORS[n.column]);

    const sources: number[] = [];
    const targets: number[] = [];
    const values: number[] = [];
    const customdata: string[] = [];

    for (const link of flow.links) {
      const s = indexById.get(link.source);
      const tg = indexById.get(link.target);
      if (s === undefined || tg === undefined || link.value <= 0) continue;
      sources.push(s);
      targets.push(tg);
      values.push(link.value);
      const from = flow.nodes[s]?.label ?? "";
      const to = flow.nodes[tg]?.label ?? "";
      customdata.push(`${from} → ${to}`);
    }

    if (!values.length) return null;

    const textColor = isDark ? "#e5e7eb" : "#374151";
    const visitsWord = t("overview.charts.sankey.visits");

    return {
      data: [
        {
          type: "sankey",
          arrangement: "snap",
          orientation: "h",
          valueformat: ".0f",
          valuesuffix: ` ${visitsWord}`,
          node: {
            pad: 18,
            thickness: 18,
            line: { color: isDark ? "#1f2937" : "#ffffff", width: 1 },
            label: labels,
            color: colors,
            hovertemplate: `<b>%{value:.0f}</b><br>%{label}<extra></extra>`,
          },
          link: {
            source: sources,
            target: targets,
            value: values,
            color: isDark ? LINK_COLOR_DARK : LINK_COLOR,
            customdata,
            hovertemplate:
              `<b>%{customdata}</b><br>` +
              `${visitsWord}: %{value:.0f}<extra></extra>`,
          },
        },
      ],
      layout: {
        margin: { l: 8, r: 8, t: 8, b: 8 },
        paper_bgcolor: "transparent",
        plot_bgcolor: "transparent",
        font: { size: 12, color: textColor, family: "inherit" },
        height: 340,
      },
    };
  }, [flow, isDark, t]);

  if (!figure || flow.totalVisitors === 0) {
    return <StateView kind="empty" message={t("overview.charts.sankey.empty")} />;
  }

  return (
    <div className="w-full">
      <Plot
        data={figure.data}
        layout={figure.layout}
        figureKey={`sankey-${flow.totalVisitors}-${flow.links.length}-${isDark ? "d" : "l"}`}
        style={{ width: "100%", height: 340 }}
        className="w-full"
      />
      <p className="mt-1 text-center text-[11px] text-muted-foreground">
        {t("overview.charts.sankey.hint")}
      </p>
    </div>
  );
}

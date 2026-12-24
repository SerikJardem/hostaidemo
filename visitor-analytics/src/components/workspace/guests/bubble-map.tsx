"use client";

import * as React from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { countDayKey } from "@/lib/count-day";
import { Plot, type PlotClickPoint } from "../plot";
import { SEGMENT_COLORS } from "@/lib/segments";
import { useT } from "@/lib/i18n/use-t";
import type { GuestMapPoint, GuestSegment } from "@/lib/types";

interface BubbleMapProps {
  points: GuestMapPoint[];
  onGuestClick: (id: string) => void;
}

export function BubbleMap({ points, onGuestClick }: BubbleMapProps) {
  const { t } = useT();
  const todayKey = React.useMemo(() => countDayKey(new Date()), []);

  const { data, layout, figureKey } = React.useMemo(() => {
    const xs: number[] = [];
    const ys: number[] = [];
    const sizes: number[] = [];
    const colors: string[] = [];
    const texts: string[] = [];
    const cds: { id: string; name: string; ref: string; segment: string; visits: number; total: number; last: string }[] = [];

    for (const p of points) {
      const last = p.lastVisit
        ? differenceInCalendarDays(parseISO(todayKey), parseISO(countDayKey(new Date(p.lastVisit))))
        : null;
      const x = last ?? 0;
      const y = p.totalVisitCount;
      const size = 10 + Math.sqrt(p.totalVisitCount) * 6;
      xs.push(x);
      ys.push(y);
      sizes.push(size);
      colors.push(SEGMENT_COLORS[p.segment]);
      texts.push(p.name);
      cds.push({
        id: p.id,
        name: p.name,
        ref: p.refCode,
        segment: t(`segments.${p.segment}`),
        visits: p.visitCount,
        total: p.totalVisitCount,
        last: p.lastVisit ? t("social.bubbleMap.daysAgo", { n: last ?? 0 }) : t("social.bubbleMap.noVisits"),
      });
    }

    const trace = {
      type: "scatter",
      mode: "markers",
      x: xs,
      y: ys,
      text: texts,
      customdata: cds,
      marker: {
        size: sizes,
        color: colors,
        opacity: 0.82,
        line: { color: "#ffffff", width: 1.5 },
        sizemode: "diameter" as const,
      },
      hovertemplate:
        "<b>%{customdata.name}</b><br>" +
        "%{customdata.ref}<br>" +
        `${t("social.graph.segment")}: %{customdata.segment}<br>` +
        `${t("social.bubbleMap.visitsPeriod")}: %{customdata.visits}<br>` +
        `${t("social.bubbleMap.totalVisits")}: %{customdata.total}<br>` +
        `${t("social.bubbleMap.lastVisit")}: %{customdata.last}<br>` +
        "<extra></extra>",
      hoverlabel: { bgcolor: "#ffffff", bordercolor: "#e5e7eb", font: { size: 12 } },
    };

    const maxX = Math.max(1, ...xs);
    const maxY = Math.max(1, ...ys);
    const lay = {
      autosize: true,
      margin: { l: 48, r: 16, t: 16, b: 48 },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      xaxis: {
        title: { text: t("social.bubbleMap.xAxis"), font: { size: 11, color: "#6b7280" } },
        gridcolor: "#f1f1f1",
        zerolinecolor: "#e5e7eb",
        tickfont: { size: 10, color: "#9ca3af" },
        range: [-1.5, maxX + 1.5],
      },
      yaxis: {
        title: { text: t("social.bubbleMap.yAxis"), font: { size: 11, color: "#6b7280" } },
        gridcolor: "#f1f1f1",
        zerolinecolor: "#e5e7eb",
        tickfont: { size: 10, color: "#9ca3af" },
        range: [0, maxY + 1],
      },
      hovermode: "closest",
      dragmode: "pan",
      showlegend: false,
    };
    return { data: [trace], layout: lay, figureKey: `${points.length}-${maxX}-${maxY}-${t.locale}` };
  }, [points, todayKey, t]);

  const onClick = React.useCallback(
    (pts: PlotClickPoint[]) => {
      const p = pts[0];
      if (!p) return;
      const cd = p.customdata as { id?: string } | undefined;
      if (cd?.id) onGuestClick(cd.id);
    },
    [onGuestClick],
  );

  return (
    <div className="relative">
      <Plot
        data={data}
        layout={layout}
        onClick={onClick}
        figureKey={figureKey}
        className="h-[460px] w-full"
        style={{ minHeight: 460 }}
      />
      <BubbleLegend />
      <QuadrantGuide maxX={Math.max(1, ...(data[0].x as number[]))} maxY={Math.max(1, ...(data[0].y as number[]))} />
    </div>
  );
}

function BubbleLegend() {
  const { t, locale } = useT();
  const segs: Exclude<GuestSegment, "employee">[] = ["new", "returning", "frequent"];
  return (
    <div className="pointer-events-none absolute right-2 top-2 flex flex-col gap-1 rounded-lg border border-border/60 bg-background/85 px-2.5 py-1.5 text-[11px] backdrop-blur">
      {segs.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full" style={{ backgroundColor: SEGMENT_COLORS[s] }} />
          <span className="font-medium">{t(`segments.${s}`)}</span>
        </span>
      ))}
      <span className="mt-0.5 text-[10px] text-muted-foreground">{t("social.bubbleMap.sizeLegend")}</span>
    </div>
  );
}

/** Soft quadrant labels that explain how to read the bubble map. */
function QuadrantGuide({ maxX, maxY }: { maxX: number; maxY: number }) {
  const { t, locale } = useT();
  const annotations = [
    { x: maxX * 0.12, y: maxY * 0.92, text: t("social.bubbleMap.quadrantFrequentRecent"), align: "left" },
    { x: maxX * 0.12, y: maxY * 0.12, text: t("social.bubbleMap.quadrantRareRecent"), align: "left" },
    { x: maxX * 0.88, y: maxY * 0.92, text: t("social.bubbleMap.quadrantFrequentLapsed"), align: "right" },
    { x: maxX * 0.88, y: maxY * 0.12, text: t("social.bubbleMap.quadrantRareLapsed"), align: "right" },
  ];
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-12 top-4 hidden lg:block">
      {annotations.map((a) => (
        <span
          key={a.text}
          className="absolute select-none text-[10px] font-medium uppercase tracking-wide text-muted-foreground/60"
          style={{
            left: `${(parseFloat(String(a.x)) / maxX) * 100}%`,
            top: `${100 - (parseFloat(String(a.y)) / maxY) * 100}%`,
            textAlign: a.align as "left" | "right",
            transform: "translateY(-50%)",
          }}
        >
          {a.text}
        </span>
      ))}
    </div>
  );
}

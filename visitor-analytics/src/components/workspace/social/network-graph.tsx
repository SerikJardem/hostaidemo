"use client";

import * as React from "react";
import { runForceLayout } from "./force-layout";
import { STRENGTH_COLORS } from "@/lib/segments";
import { segmentRingColor } from "@/lib/overview-colors";
import { useT } from "@/lib/i18n/use-t";
import { BASE_PATH } from "@/lib/config";
import type { SocialNode, SocialEdge, GuestSegment } from "@/lib/types";

const W = 720;
const H = 460;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (!parts[0]) return "?";
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : (parts[0][0] + parts[1][0]).toUpperCase();
}

function photoSrc(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http") || url.startsWith(BASE_PATH)) return url;
  return `${BASE_PATH}${url.startsWith("/") ? url : `/${url}`}`;
}

interface NetworkGraphProps {
  nodes: SocialNode[];
  edges: SocialEdge[];
  highlightId: string | null;
  onNodeClick: (id: string) => void;
  onEdgeClick: (a: string, b: string) => void;
}

export function NetworkGraph({ nodes, edges, highlightId, onNodeClick, onEdgeClick }: NetworkGraphProps) {
  const { t } = useT();
  const nodeIds = React.useMemo(() => nodes.map((n) => n.id), [nodes]);
  const simEdges = React.useMemo(
    () => edges.map((e) => ({ a: e.a, b: e.b, weight: e.sharedDates })),
    [edges],
  );
  const layout = React.useMemo(() => runForceLayout(nodeIds, simEdges, W, H), [nodeIds, simEdges]);
  const [broken, setBroken] = React.useState<Set<string>>(() => new Set());
  const [hover, setHover] = React.useState<{ x: number; y: number; text: string } | null>(null);
  const [view, setView] = React.useState({ x: 0, y: 0, k: 1 });
  const drag = React.useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  const matchWeight = React.useMemo(() => {
    const w = new Map<string, number>();
    for (const e of edges) {
      w.set(e.a, (w.get(e.a) ?? 0) + e.sharedDates);
      w.set(e.b, (w.get(e.b) ?? 0) + e.sharedDates);
    }
    return w;
  }, [edges]);
  const maxWeight = Math.max(1, ...matchWeight.values());
  const maxShared = Math.max(1, ...edges.map((e) => e.sharedDates));

  const radiusOf = React.useCallback(
    (id: string) => 16 + ((matchWeight.get(id) ?? 1) / maxWeight) * 16,
    [matchWeight, maxWeight],
  );

  const onWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    setView((v) => ({ ...v, k: Math.min(2.6, Math.max(0.65, v.k * factor)) }));
  };

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[440px] w-full cursor-grab touch-none active:cursor-grabbing"
        role="img"
        aria-label={t("social.controls.graph")}
        onWheel={onWheel}
        onPointerDown={(e) => {
          if ((e.target as Element).closest("[data-node], [data-edge]")) return;
          (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const dx = ((e.clientX - drag.current.x) * (W / rect.width)) / view.k;
          const dy = ((e.clientY - drag.current.y) * (H / rect.height)) / view.k;
          setView((v) => ({ ...v, x: drag.current!.vx + dx, y: drag.current!.vy + dy }));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {edges.map((e) => {
            const a = layout.get(e.a);
            const b = layout.get(e.b);
            if (!a || !b) return null;
            const dim = highlightId != null;
            const width = 2 + (e.sharedDates / maxShared) * 6;
            const color = e.strength === "strong" ? STRENGTH_COLORS.strong : STRENGTH_COLORS.preliminary;
            return (
              <g key={`${e.a}-${e.b}`} data-edge="1">
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="transparent"
                  strokeWidth={16}
                  className="cursor-pointer"
                  onClick={() => onEdgeClick(e.a, e.b)}
                />
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={color}
                  strokeWidth={width}
                  strokeOpacity={dim ? 0.18 : 0.8}
                  className="pointer-events-none"
                />
              </g>
            );
          })}
          {nodes.map((n) => {
            const pos = layout.get(n.id);
            if (!pos) return null;
            const r = radiusOf(n.id);
            const src = broken.has(n.id) ? null : photoSrc(n.photoUrl);
            const dim = highlightId != null && highlightId !== n.id;
            const clip = `avatar-${n.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
            const label = n.name.length > 16 ? `${n.name.slice(0, 15)}…` : n.name;
            return (
              <g
                key={n.id}
                data-node="1"
                className="cursor-pointer"
                opacity={dim ? 0.28 : 1}
                onClick={() => onNodeClick(n.id)}
                onPointerEnter={(e) =>
                  setHover({
                    x: e.clientX,
                    y: e.clientY,
                    text: `${n.name} · ${n.refCode} · ${t("social.graph.hoverVisits")}: ${n.visitCount} · ${t("social.graph.hoverLinks")}: ${n.degree}`,
                  })
                }
                onPointerLeave={() => setHover(null)}
              >
                <defs>
                  <clipPath id={clip}>
                    <circle cx={pos.x} cy={pos.y} r={r - 2} />
                  </clipPath>
                </defs>
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={r}
                  fill="var(--card)"
                  stroke={segmentRingColor(n.segment)}
                  strokeWidth={3}
                />
                {src ? (
                  <image
                    href={src}
                    xlinkHref={src}
                    x={pos.x - r + 2}
                    y={pos.y - r + 2}
                    width={(r - 2) * 2}
                    height={(r - 2) * 2}
                    clipPath={`url(#${clip})`}
                    preserveAspectRatio="xMidYMid slice"
                    onError={() => setBroken((prev) => new Set(prev).add(n.id))}
                  />
                ) : (
                  <text
                    x={pos.x}
                    y={pos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={Math.max(10, r * 0.46)}
                    fill="var(--foreground)"
                    className="pointer-events-none"
                  >
                    {initials(n.name)}
                  </text>
                )}
                <text
                  x={pos.x}
                  y={pos.y + r + 13}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--muted-foreground)"
                  className="pointer-events-none"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      {hover ? (
        <div
          className="pointer-events-none fixed z-50 max-w-xs rounded-md border border-border/70 bg-popover px-2 py-1 text-[11px] shadow-md"
          style={{ left: hover.x + 12, top: hover.y + 12 }}
        >
          {hover.text}
        </div>
      ) : null}
      <NodeLegend />
    </div>
  );
}

function NodeLegend() {
  const { t } = useT();
  const segs: GuestSegment[] = ["new", "returning", "frequent"];
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
      {segs.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span
            className="inline-block size-3 rounded-full bg-card"
            style={{ boxShadow: `inset 0 0 0 2px ${segmentRingColor(s)}` }}
          />
          {t(`segments.${s}`)}
        </span>
      ))}
      <span className="mx-1 h-3 w-px bg-border" />
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-1.5 w-5 rounded-full" style={{ backgroundColor: STRENGTH_COLORS.strong }} />
        {t("social.legend.strong")}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-1.5 w-5 rounded-full" style={{ backgroundColor: STRENGTH_COLORS.preliminary }} />
        {t("social.legend.preliminary")}
      </span>
      <span className="text-muted-foreground">· {t("social.legend.sizeByDegree")}</span>
    </div>
  );
}

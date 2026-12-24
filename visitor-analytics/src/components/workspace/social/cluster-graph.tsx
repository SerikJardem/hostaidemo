"use client";

import * as React from "react";
import { BASE_PATH } from "@/lib/config";
import {
  buildClusterView,
  clusterCanvas,
  layoutClusters,
  type ClusterNode,
} from "@/lib/cluster-graph";
import { segmentRingColor } from "@/lib/overview-colors";
import { useT } from "@/lib/i18n/use-t";
import type { ArrivalCompany, GuestSegment } from "@/lib/types";

function photoSrc(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http") || url.startsWith(BASE_PATH)) return url;
  return `${BASE_PATH}${url.startsWith("/") ? url : `/${url}`}`;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (!parts[0]) return "?";
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : (parts[0][0] + parts[1][0]).toUpperCase();
}

function segmentOf(visitCount: number): GuestSegment {
  if (visitCount >= 4) return "frequent";
  if (visitCount >= 2) return "returning";
  return "new";
}

export function ClusterGraph({
  companies,
  search,
  onNodeClick,
}: {
  companies: ArrivalCompany[];
  search: string;
  onNodeClick: (id: string) => void;
}) {
  const { t } = useT();
  const view = React.useMemo(() => buildClusterView(companies), [companies]);
  const canvas = clusterCanvas(view.clusters.length);
  const maxReach = Math.max(1, ...view.nodes.map((node) => node.reach));
  const radiusOf = React.useCallback(
    (node: ClusterNode) => 16 + (node.reach / maxReach) * 18,
    [maxReach],
  );
  const layout = React.useMemo(
    () =>
      layoutClusters(
        view.nodes.map((node) => ({
          id: node.id,
          clusterId: node.clusterId,
          r: radiusOf(node),
          hub: node.hub,
        })),
        view.links,
        view.clusters.map((cluster) => cluster.id),
        canvas.width,
        canvas.height,
      ),
    [view, canvas.width, canvas.height, radiusOf],
  );

  const [broken, setBroken] = React.useState<Set<string>>(() => new Set());
  const [hover, setHover] = React.useState<{ x: number; y: number; text: string } | null>(null);
  const [pan, setPan] = React.useState({ x: 0, y: 0, k: 1 });
  const drag = React.useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  const query = search.trim().toLowerCase();
  const highlightId = query
    ? (view.nodes.find(
        (node) => node.name.toLowerCase().includes(query) || node.refCode.toLowerCase().includes(query),
      )?.id ?? null)
    : null;

  const onWheel = (event: React.WheelEvent<SVGSVGElement>) => {
    event.preventDefault();
    const factor = event.deltaY > 0 ? 0.9 : 1.1;
    setPan((current) => ({ ...current, k: Math.min(2.4, Math.max(0.6, current.k * factor)) }));
  };

  return (
    <div>
      <svg
        viewBox={`0 0 ${canvas.width} ${canvas.height}`}
        className="h-[520px] w-full cursor-grab touch-none active:cursor-grabbing"
        role="img"
        aria-label={t("social.controls.graph")}
        onWheel={onWheel}
        onPointerDown={(event) => {
          if ((event.target as Element).closest("[data-node]")) return;
          (event.currentTarget as SVGSVGElement).setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY, vx: pan.x, vy: pan.y };
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const dx = ((event.clientX - drag.current.x) * (canvas.width / rect.width)) / pan.k;
          const dy = ((event.clientY - drag.current.y) * (canvas.height / rect.height)) / pan.k;
          setPan((current) => ({ ...current, x: drag.current!.vx + dx, y: drag.current!.vy + dy }));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <g transform={`translate(${pan.x} ${pan.y}) scale(${pan.k})`}>
          {view.links.map((link) => {
            const a = layout.get(link.a);
            const b = layout.get(link.b);
            if (!a || !b) return null;
            return (
              <line
                key={`${link.a}-${link.b}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="var(--viz-loyal-repeat)"
                strokeWidth={link.bridge ? 1.5 : 2.5 + Math.min(link.weight, 3)}
                strokeOpacity={highlightId != null ? 0.15 : link.bridge ? 0.35 : 0.85}
                strokeDasharray={link.bridge ? "4 4" : undefined}
              />
            );
          })}
          {view.nodes.map((node) => {
            const pos = layout.get(node.id);
            if (!pos) return null;
            const r = radiusOf(node);
            const src = broken.has(node.id) ? null : photoSrc(node.photoUrl);
            const dim = highlightId != null && highlightId !== node.id;
            const clip = `cluster-${node.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
            const label = node.name.length > 12 ? `${node.name.slice(0, 11)}…` : node.name;
            return (
              <g
                key={node.id}
                data-node="1"
                className="cursor-pointer"
                opacity={dim ? 0.28 : 1}
                onClick={() => onNodeClick(node.id)}
                onPointerEnter={(event) =>
                  setHover({
                    x: event.clientX,
                    y: event.clientY,
                    text: `${node.name} · ${t("social.companies.withPeople", { n: node.reach })}`,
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
                  stroke={segmentRingColor(segmentOf(node.visitCount))}
                  strokeWidth={node.hub ? 4 : 3}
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
                    onError={() => setBroken((prev) => new Set(prev).add(node.id))}
                  />
                ) : (
                  <text
                    x={pos.x}
                    y={pos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={Math.max(10, r * 0.42)}
                    fill="var(--foreground)"
                    className="pointer-events-none"
                  >
                    {initials(node.name)}
                  </text>
                )}
                <text
                  x={pos.x}
                  y={pos.y + r + 14}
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
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{t("social.graph.clusterNote")}</p>
    </div>
  );
}

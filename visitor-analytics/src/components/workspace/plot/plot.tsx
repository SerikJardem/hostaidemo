"use client";

import * as React from "react";

/**
 * Thin, reliable Plotly wrapper (no react-plotly dependency).
 * Dynamically imports plotly.js-dist-min at runtime (client-only), handles
 * resize, and exposes click events. Keeps the heavy plotly bundle out of SSR.
 */

export interface PlotClickPoint {
  curveNumber: number;
  pointNumber: number;
  pointIndex: number;
  data: Record<string, unknown>;
  customdata?: unknown;
}

interface PlotProps {
  data: Record<string, unknown>[];
  layout: Record<string, unknown>;
  config?: Record<string, unknown>;
  onClick?: (points: PlotClickPoint[]) => void;
  className?: string;
  style?: React.CSSProperties;
  /** Stable key; when it changes the figure is fully rebuilt. */
  figureKey?: string;
}

export function Plot({ data, layout, config, onClick, className, style, figureKey }: PlotProps) {
  const elRef = React.useRef<HTMLDivElement>(null);
  const plotlyRef = React.useRef<typeof import("plotly.js-dist-min") | null>(null);
  const clickHandlerRef = React.useRef<((points: PlotClickPoint[]) => void) | undefined>(onClick);
  clickHandlerRef.current = onClick;

  // Build / update the figure whenever data/layout/config change.
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!elRef.current) return;
      if (!plotlyRef.current) {
        plotlyRef.current = await import("plotly.js-dist-min");
      }
      if (cancelled || !elRef.current || !plotlyRef.current) return;
      const Plotly = plotlyRef.current;
      const el = elRef.current;
      try {
        await Plotly.react(el, data, layout, {
          displaylogo: false,
          responsive: true,
          displayModeBar: false,
          ...(config ?? {}),
        });
        // (Re)attach the click listener now that plotly has initialized the element.
        const handler = (e: { points?: PlotClickPoint[] }) => {
          if (e.points && e.points.length) {
            clickHandlerRef.current?.(e.points);
          }
        };
        el.on("plotly_click", handler);
      } catch {
        /* ignore transient react errors during hot reload */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [data, layout, config, figureKey]);

  // Responsive resize observer.
  React.useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (plotlyRef.current && el) {
        try {
          plotlyRef.current.Plots.resize(el);
        } catch {
          /* ignore */
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Cleanup on unmount.
  React.useEffect(() => {
    const el = elRef.current;
    const pl = plotlyRef;
    return () => {
      if (el && pl.current) {
        try {
          pl.current.purge(el);
        } catch {
          /* ignore */
        }
      }
    };
  }, []);

  return <div ref={elRef} className={className} style={style} />;
}

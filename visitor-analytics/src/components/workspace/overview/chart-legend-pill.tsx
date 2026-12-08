"use client";

import * as React from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatCount } from "@/lib/overview-colors";

export function LegendSwatch({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-2.5 shrink-0 rounded-[3px] shadow-[inset_0_0_0_1px_oklch(0_0_0/0.08)]",
        className,
      )}
      style={{ backgroundColor: color }}
    />
  );
}

/**
 * Clickable chart legend entry. Nothing is ever clipped: in `row` the value
 * wraps under the label when the line is too narrow; in `tile` label, count
 * and share each get their own line.
 */
export function ChartLegendPill({
  color,
  swatch,
  label,
  count,
  share,
  showCount = true,
  showShare = true,
  variant = "row",
  children,
  className,
}: {
  color: string;
  /** Optional custom swatch (e.g. stacked gender chips). Defaults to a solid color. */
  swatch?: React.ReactNode;
  label: string;
  count: number;
  share: string;
  /** Hide the headcount when the chart already prints it. */
  showCount?: boolean;
  /** Hide the share when the chart already prints it. */
  showShare?: boolean;
  variant?: "row" | "tile";
  children: React.ReactNode;
  className?: string;
}) {
  const base =
    "w-full min-w-0 rounded-md border border-border/60 bg-card text-left text-xs transition-colors hover:border-border hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-border data-[state=open]:bg-muted/40";
  const mark = swatch ?? <LegendSwatch color={color} />;
  const markTile = swatch ?? <LegendSwatch color={color} className="size-2" />;

  return (
    <Popover>
      <PopoverTrigger asChild>
        {variant === "row" ? (
          <button
            type="button"
            className={cn(base, "flex flex-wrap items-center gap-x-4 gap-y-0.5 py-2 pl-3 pr-3.5", className)}
          >
            <span className="flex min-w-0 flex-1 items-center gap-2">
              {mark}
              <span className="min-w-0 truncate font-medium leading-snug text-foreground">{label}</span>
            </span>
            {showCount || showShare ? (
              <span className="ml-auto flex shrink-0 items-baseline gap-1.5 whitespace-nowrap tabular-nums">
                {showCount ? (
                  <span className="text-[13px] font-semibold text-foreground">{formatCount(count)}</span>
                ) : null}
                {showShare ? (
                  <span className={cn(
                    "min-w-[2.25rem] text-right",
                    showCount ? "text-muted-foreground" : "text-[13px] font-semibold text-foreground",
                  )}>{share}</span>
                ) : null}
              </span>
            ) : null}
          </button>
        ) : (
          <button
            type="button"
            className={cn(base, "flex flex-col items-start gap-1 px-2.5 py-2", className)}
          >
            <span className="flex min-w-0 max-w-full items-center gap-1">
              {markTile}
              <span className="whitespace-nowrap font-medium leading-tight text-muted-foreground">{label}</span>
            </span>
            <span className="flex max-w-full flex-col tabular-nums leading-tight">
              {showCount ? (
                <span className="whitespace-nowrap text-[13px] font-semibold text-foreground">{formatCount(count)}</span>
              ) : null}
              <span className={cn(
                "whitespace-nowrap",
                showCount ? "text-muted-foreground" : "text-[13px] font-semibold text-foreground",
              )}>{share}</span>
            </span>
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-60 p-3" align="start">
        {children}
      </PopoverContent>
    </Popover>
  );
}

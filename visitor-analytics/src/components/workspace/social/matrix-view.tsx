"use client";

import * as React from "react";
import type { SocialNode, MatrixCell } from "@/lib/types";
import { GuestAvatar } from "../shared";
import { segmentRingColor } from "@/lib/overview-colors";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

export function MatrixView({
  nodes,
  cells,
  filterText,
  onCellClick,
}: {
  nodes: SocialNode[];
  cells: MatrixCell[];
  filterText: string;
  onCellClick: (a: string, b: string) => void;
}) {
  const { t } = useT();
  const q = filterText.trim().toLowerCase();
  const visible = q
    ? nodes.filter((n) => n.name.toLowerCase().includes(q) || n.refCode.toLowerCase().includes(q))
    : nodes;

  const cellMap = React.useMemo(() => {
    const m = new Map<string, MatrixCell>();
    for (const c of cells) m.set(key(c.a, c.b), c);
    return m;
  }, [cells]);

  const maxShared = Math.max(1, ...cells.map((c) => c.sharedDates));

  if (visible.length < 2) {
    return (
      <div className="flex h-[440px] items-center justify-center rounded-lg border border-border/60 bg-[var(--brand-soft)] text-sm text-muted-foreground">
        {q ? t("social.matrix.notEnough") : t("social.matrix.notEnoughGeneric")}
      </div>
    );
  }

  return (
    <div className="overflow-auto scroll-thin rounded-lg border border-border/60 bg-[var(--brand-soft)] p-2">
      <div
        className="grid gap-px"
        style={{ gridTemplateColumns: `auto repeat(${visible.length}, minmax(34px, 1fr))` }}
      >
        {/* header row */}
        <div />
        {visible.map((n) => (
          <div key={`h-${n.id}`} className="flex justify-center pb-1" title={`${n.name} · ${n.refCode}`}>
            <div className="[writing-mode:vertical-rl] rotate-180 truncate text-[10px] text-muted-foreground" style={{ maxWidth: 60 }}>
              {n.name}
            </div>
          </div>
        ))}
        {/* rows */}
        {visible.map((rowGuest) => (
          <React.Fragment key={`r-${rowGuest.id}`}>
            <div className="flex items-center justify-end gap-1.5 pr-1.5" title={`${rowGuest.name} · ${rowGuest.refCode}`}>
              <span className="truncate text-[10px] text-muted-foreground" style={{ maxWidth: 70 }}>
                {rowGuest.name}
              </span>
              <span
                className="inline-flex shrink-0 rounded-full"
                style={{ boxShadow: `0 0 0 2px ${segmentRingColor(rowGuest.segment)}` }}
              >
                <GuestAvatar name={rowGuest.name} photoUrl={rowGuest.photoUrl} refCode={rowGuest.refCode} className="size-6" />
              </span>
            </div>
            {visible.map((colGuest) => {
              if (rowGuest.id === colGuest.id) {
                return <div key={`${rowGuest.id}-${colGuest.id}`} className="aspect-square rounded-[3px] bg-muted/30" />;
              }
              const c = cellMap.get(key(rowGuest.id, colGuest.id));
              if (!c) {
                return <div key={`${rowGuest.id}-${colGuest.id}`} className="aspect-square rounded-[3px] bg-transparent" />;
              }
              const intensity = Math.min(1, c.sharedDates / maxShared);
              const bg =
                c.strength === "strong"
                  ? `color-mix(in oklch, var(--brand) ${Math.round(18 + intensity * 72)}%, transparent)`
                  : `color-mix(in oklch, var(--warn) ${Math.round(18 + intensity * 62)}%, transparent)`;
              return (
                <button
                  key={`${rowGuest.id}-${colGuest.id}`}
                  onClick={() => onCellClick(rowGuest.id, colGuest.id)}
                  title={`${c.sharedDates} ${t("social.matrix.matches")}`}
                  className={cn(
                    "aspect-square rounded-[3px] transition hover:ring-2 hover:ring-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  )}
                  style={{ backgroundColor: bg }}
                  aria-label={`${rowGuest.name} · ${colGuest.name} · ${c.sharedDates} ${t("social.matrix.matches")}`}
                >
                  <span className="flex size-full items-center justify-center text-[10px] font-semibold text-foreground/80">
                    {c.sharedDates}
                  </span>
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function key(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

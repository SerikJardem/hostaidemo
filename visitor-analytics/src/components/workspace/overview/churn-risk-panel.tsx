"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { useResolvedRange } from "@/lib/use-range";
import { useT } from "@/lib/i18n/use-t";
import { fetchChurnRisk, qk } from "@/lib/api";
import { useWorkspace } from "@/store/workspace";
import { GuestAvatar, StateView } from "../shared";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ChurnRiskGuest } from "@/lib/types";

const LIMIT = 8;

export function ChurnRiskPanel() {
  const { t } = useT();
  const { venueId, from, to } = useResolvedRange();
  const openGuest = useWorkspace((s) => s.openGuest);

  const enabled = !!venueId && !!from && !!to;
  const { data, isLoading, isError } = useQuery({
    queryKey: venueId ? qk.churnRisk(venueId, from, to) : ["churnRisk", "empty"],
    queryFn: () => fetchChurnRisk(venueId!, { from, to }, LIMIT),
    enabled,
    staleTime: 60_000,
  });

  return (
    <div className="relative min-h-[280px] lg:min-h-0">
    <div className="flex h-full min-h-[280px] flex-col overflow-hidden rounded-xl border border-border/70 bg-card lg:absolute lg:inset-0 lg:min-h-0">
      <div className="flex min-h-10 shrink-0 items-center justify-between border-b border-border/60 px-3 py-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <AlertTriangle className="size-4 text-[var(--warn)]" />
            {t("overview.charts.churnList.title")}
          </h3>
        </div>
        {data?.length ? (
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
            {data.length}
          </span>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
        {isLoading ? (
          <div className="space-y-2 p-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : isError ? (
          <StateView kind="error" message={t("misc.error")} />
        ) : !data || data.length === 0 ? (
          <StateView kind="empty" message={t("overview.charts.churnList.empty")} />
        ) : (
          <div className="divide-y divide-border/60">
            {data.map((guest, i) => (
              <ChurnRow key={guest.id} rank={i + 1} guest={guest} onClick={() => openGuest(guest.id)} />
            ))}
          </div>
        )}
      </div>
    </div>
    </div>
  );
}

/** One label: a real name when the venue set one, otherwise the guest key. */
function visitorLabel(guest: ChurnRiskGuest): { text: string; isName: boolean } {
  const name = guest.name.trim();
  const key = guest.refCode.trim();
  if (guest.hasCustomName && name && name !== key) return { text: name, isName: true };
  return { text: key || name, isName: false };
}

function ChurnRow({
  rank,
  guest,
  onClick,
}: {
  rank: number;
  guest: ChurnRiskGuest;
  onClick: () => void;
}) {
  const { t } = useT();
  const label = visitorLabel(guest);
  const cadence = Number.isInteger(guest.cadenceDays) ? guest.cadenceDays : guest.cadenceDays.toFixed(1);
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left transition hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--warn)]/15 text-[11px] font-bold tabular-nums text-[var(--warn)]">
        {rank}
      </span>
      <GuestAvatar name={label.text} photoUrl={guest.photoUrl} refCode={guest.refCode} className="size-8" />
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "truncate",
            label.isName ? "text-sm font-medium" : "font-mono text-xs text-foreground/90",
          )}
        >
          {label.text}
        </div>
        <div className="truncate text-[11px] text-muted-foreground">
          {t("overview.charts.churnList.cadence", { n: cadence })}
        </div>
      </div>
      <div className="text-right">
        <div className="text-sm font-semibold tabular-nums text-[var(--warn)]">
          {t("overview.charts.churnList.late", { n: guest.daysSince })}
        </div>
      </div>
    </button>
  );
}

"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Sun, Moon, Sparkles, Award, Clock3, Trophy } from "lucide-react";
import { useResolvedRange } from "@/lib/use-range";
import { useI18n } from "@/lib/i18n/store";
import { useT } from "@/lib/i18n/use-t";
import { fetchTopVisitors, qk } from "@/lib/api";
import { useWorkspace } from "@/store/workspace";
import { GuestAvatar, StateView } from "../shared";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { TopVisitor, TimeCohort, LoyaltyStatus } from "@/lib/types";

const TOP_LIMIT = 10;

export function TopVisitorsPanel() {
  const { t } = useT();
  const locale = useI18n((s) => s.locale);
  const { venueId, from, to } = useResolvedRange();
  const openGuest = useWorkspace((s) => s.openGuest);

  const enabled = !!venueId && !!from && !!to;
  const { data, isLoading, isError } = useQuery({
    queryKey: venueId ? qk.topVisitors(venueId, from, to, locale, TOP_LIMIT) : ["topVisitors", "empty"],
    queryFn: () => fetchTopVisitors(venueId!, { from, to }, locale, TOP_LIMIT),
    enabled,
    staleTime: 60_000,
  });

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border/70 bg-card">
      <div className="flex min-h-10 shrink-0 items-center justify-between border-b border-border/60 px-3 py-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Trophy className="size-4 text-[var(--brand)]" />
            {t("overview.charts.topVisitors.title")}
          </h3>
        </div>
        {data?.length ? (
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
            {data.length}
          </span>
        ) : null}
      </div>

      <div>
        {isLoading ? (
          <div className="space-y-2 p-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : isError ? (
          <StateView kind="error" message={t("misc.error")} />
        ) : !data || data.length === 0 ? (
          <StateView kind="empty" message={t("overview.charts.topVisitors.empty")} />
        ) : (
          <div className="divide-y divide-border/60">
            {data.map((v, i) => (
              <TopVisitorRow
                key={v.id}
                rank={i + 1}
                v={v}
                onClick={() => openGuest(v.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** One label: a real name when the venue set one, otherwise the guest key. */
function visitorLabel(v: TopVisitor): { text: string; isName: boolean } {
  const name = v.name.trim();
  const key = v.refCode.trim();
  if (v.hasCustomName !== false && name && name !== key) return { text: name, isName: true };
  return { text: key || name, isName: false };
}

function TopVisitorRow({
  rank,
  v,
  onClick,
}: {
  rank: number;
  v: TopVisitor;
  onClick: () => void;
}) {
  const { t } = useT();
  const isLeader = rank === 1;
  const label = visitorLabel(v);

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 px-2 py-1.5 text-left transition hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tabular-nums",
          isLeader ? "bg-amber-500 text-white" : "bg-muted text-muted-foreground",
        )}
      >
        {rank}
      </span>

      <GuestAvatar name={label.text} photoUrl={v.photoUrl} refCode={v.refCode} className="size-7" />

      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            "block truncate text-[13px] leading-tight",
            label.isName ? "font-medium" : "font-mono text-xs text-foreground/90",
          )}
        >
          {label.text}
        </span>
        {v.gender || v.ageRange ? (
          <span className="mt-0.5 truncate text-[11px] leading-tight text-muted-foreground">
            {[
              v.gender === "male"
                ? t("overview.charts.topVisitors.demoMale")
                : v.gender === "female"
                  ? t("overview.charts.topVisitors.demoFemale")
                  : null,
              v.ageRange ? t("overview.charts.topVisitors.demoAge", { range: v.ageRange }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        ) : null}
      </span>

      <span className="shrink-0 text-right">
        <span className="block text-xs font-semibold tabular-nums leading-tight">{v.visitCount}</span>
        <span className="block text-[10px] leading-tight text-muted-foreground">
          {t("overview.charts.topVisitors.visits")}
        </span>
      </span>

      <span className="flex shrink-0 items-center">
        <LoyaltyBadge status={v.loyaltyStatus} />
        <TimeCohortIcon cohort={v.timeCohort} />
      </span>
    </button>
  );
}

function TimeCohortIcon({ cohort }: { cohort: TimeCohort }) {
  const { t } = useT();
  if (cohort === "daytime") {
    return (
      <span title={t("overview.charts.topVisitors.badgeDaytime")} className="flex size-5 items-center justify-center rounded-full bg-amber-500/15">
        <Sun className="size-3 text-amber-500" />
      </span>
    );
  }
  if (cohort === "evening") {
    return (
      <span title={t("overview.charts.topVisitors.badgeEvening")} className="flex size-5 items-center justify-center rounded-full bg-violet-500/15">
        <Moon className="size-3 text-violet-500" />
      </span>
    );
  }
  return (
    <span title={t("overview.charts.topVisitors.badgeMixed")} className="flex size-5 items-center justify-center rounded-full bg-muted">
      <Clock3 className="size-3 text-muted-foreground" />
    </span>
  );
}

function LoyaltyBadge({ status }: { status: LoyaltyStatus }) {
  const { t } = useT();
  if (status === "returning") {
    return (
      <span title={t("overview.charts.topVisitors.badgeReturning")} className="flex size-5 items-center justify-center rounded-full bg-amber-500/15">
        <Award className="size-3 text-amber-500" />
      </span>
    );
  }
  if (status === "newcomer") {
    return (
      <span title={t("overview.charts.topVisitors.badgeNewcomer")} className="flex size-5 items-center justify-center rounded-full bg-[var(--brand)]/15">
        <Sparkles className="size-3 text-[var(--brand)]" />
      </span>
    );
  }
  return <span className="size-5" />;
}

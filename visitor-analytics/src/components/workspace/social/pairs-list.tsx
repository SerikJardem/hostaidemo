"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, Link2 } from "lucide-react";
import type { SocialNode, SocialEdge, CohortType } from "@/lib/types";
import { GuestAvatar } from "../shared";
import { segmentRingColor } from "@/lib/overview-colors";
import { STRENGTH_COLORS } from "@/lib/segments";
import { useT } from "@/lib/i18n/use-t";

const COHORT_COLORS: Record<CohortType, string> = {
  colleagues: "#0d9488",
  friends: "#7c3aed",
  family: "#d97706",
  unclassified: "#9ca3af",
};

const COHORT_KEY: Record<CohortType, string> = {
  colleagues: "social.pairs.potentialColleagues",
  friends: "social.pairs.potentialFriends",
  family: "social.pairs.potentialFamily",
  unclassified: "",
};

interface PairsListProps {
  nodes: SocialNode[];
  edges: SocialEdge[];
  onPairClick: (a: string, b: string) => void;
}

export function PairsList({ nodes, edges, onPairClick }: PairsListProps) {
  const { t } = useT();
  const nodeMap = React.useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const sorted = React.useMemo(
    () => [...edges].sort((a, b) => b.sharedDates - a.sharedDates),
    [edges],
  );
  const maxShared = Math.max(1, ...edges.map((e) => e.sharedDates));

  return (
    <Card className="p-0">
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Link2 className="size-4 text-[var(--brand)]" />
            {t("social.pairs.title")}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("social.pairs.subtitle")}</p>
        </div>
        <Badge variant="outline" className="font-mono">{sorted.length}</Badge>
      </div>
      <div className="max-h-80 divide-y divide-border/60 overflow-y-auto scroll-thin">
        {sorted.map((e) => {
          const a = nodeMap.get(e.a);
          const b = nodeMap.get(e.b);
          if (!a || !b) return null;
          const isStrong = e.strength === "strong";
          return (
            <button
              key={`${e.a}-${e.b}`}
              onClick={() => onPairClick(e.a, e.b)}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span
                className="flex w-32 shrink-0 items-center gap-2"
                aria-label={t("social.pairs.pairAria", { a: a.name, b: b.name })}
              >
                <Ringed name={a.name} photoUrl={a.photoUrl} refCode={a.refCode} segment={a.segment} shared={e.sharedDates} maxShared={maxShared} />
                <span className="text-muted-foreground">+</span>
                <Ringed name={b.name} photoUrl={b.photoUrl} refCode={b.refCode} segment={b.segment} shared={e.sharedDates} maxShared={maxShared} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">
                  {a.name} <span className="text-muted-foreground">·</span> {b.name}
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="tabular-nums">{e.sharedDates} {t("social.pairs.matches")}</span>
                  <span>·</span>
                  <span className="tabular-nums">{t("social.pairs.median")} {e.medianMinutes} {t("social.pairs.min")}</span>
                  {e.topWeekdays.length > 0 ? (
                    <>
                      <span>·</span>
                      <span>{e.topWeekdays.join(", ")}</span>
                    </>
                  ) : null}
                </div>
              </div>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{
                  color: isStrong ? STRENGTH_COLORS.strong : STRENGTH_COLORS.preliminary,
                  backgroundColor: `${isStrong ? STRENGTH_COLORS.strong : STRENGTH_COLORS.preliminary}1a`,
                }}
              >
                {isStrong ? t("social.pairs.strong") : t("social.pairs.preliminary")}
              </span>
              {e.cohort !== "unclassified" ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
                  style={{
                    color: COHORT_COLORS[e.cohort],
                    backgroundColor: `${COHORT_COLORS[e.cohort]}1a`,
                  }}
                  title={t("social.pairs.cohortHint")}
                >
                  {t(COHORT_KEY[e.cohort])}
                </span>
              ) : null}
              <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" />
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function pairAvatarSize(shared: number, maxShared: number): string {
  const share = shared / maxShared;
  if (share >= 0.66) return "size-9";
  if (share >= 0.34) return "size-8";
  return "size-7";
}

function Ringed({
  name,
  photoUrl,
  refCode,
  segment,
  shared,
  maxShared,
}: {
  name: string;
  photoUrl: string | null;
  refCode: string;
  segment: string;
  shared: number;
  maxShared: number;
}) {
  return (
    <span
      className="inline-flex shrink-0 rounded-full"
      style={{ boxShadow: `0 0 0 2px ${segmentRingColor(segment)}` }}
    >
      <GuestAvatar name={name} photoUrl={photoUrl} refCode={refCode} className={pairAvatarSize(shared, maxShared)} />
    </span>
  );
}

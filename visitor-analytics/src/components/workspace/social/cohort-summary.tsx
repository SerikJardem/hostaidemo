"use client";

import { Briefcase, Users2, Heart, HelpCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useT } from "@/lib/i18n/use-t";
import type { CohortSummary, CohortType } from "@/lib/types";

const ICONS: Record<CohortType, typeof Briefcase> = {
  colleagues: Briefcase,
  friends: Users2,
  family: Heart,
  unclassified: HelpCircle,
};

const COLORS: Record<CohortType, string> = {
  colleagues: "#0d9488",
  friends: "#7c3aed",
  family: "#d97706",
  unclassified: "#9ca3af",
};

export function CohortSummaryCard({ cohorts }: { cohorts: CohortSummary[] }) {
  const { t } = useT();
  const visible = cohorts.filter((c) => c.count > 0);
  if (visible.length === 0) return null;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{t("social.cohorts.cardTitle")}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("social.cohorts.cardSub")}</p>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((c) => {
          const Icon = ICONS[c.type];
          const color = COLORS[c.type];
          return (
            <div
              key={c.type}
              className="rounded-lg border border-border/60 bg-card px-3 py-2.5"
            >
              <div className="flex items-center gap-2">
                <span
                  className="flex size-7 items-center justify-center rounded-full"
                  style={{ backgroundColor: `${color}1a` }}
                >
                  <Icon className="size-3.5" style={{ color }} />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium leading-tight">{c.label}</div>
                  <div className="text-[11px] text-muted-foreground">{c.signal}</div>
                </div>
                <span className="ml-auto text-lg font-semibold tabular-nums">{c.count}</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{c.caveat}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

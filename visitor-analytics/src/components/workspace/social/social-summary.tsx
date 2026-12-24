"use client";

import { Users, Link2, Network, Sparkles, Info } from "lucide-react";
import { KpiCard } from "../shared";
import { useT } from "@/lib/i18n/use-t";
import type { SocialResponse } from "@/lib/types";

export function SocialSummary({ data }: { data: SocialResponse }) {
  const { t } = useT();
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label={t("social.summary.guestsInAnalysis")}
          value={data.guestCount}
          sub={t("social.summary.guestsInAnalysisSub")}
          accent
        />
        <KpiCard
          label={t("social.summary.recurringPairs")}
          value={data.pairCount}
          sub={t("social.summary.recurringPairsSub", { strong: data.strongPairCount, prelim: data.preliminaryPairCount })}
        />
        {data.companyCount > 0 ? (
          <KpiCard
            label={t("social.summary.groups")}
            value={data.companyCount}
            sub={t("social.summary.groupsSub")}
          />
        ) : (
          <KpiCard label={t("social.summary.groups")} value="—" sub={t("social.summary.groupsNone")} />
        )}
        {data.newPatternCount !== null ? (
          <KpiCard
            label={t("social.summary.newPatterns")}
            value={data.newPatternCount}
            sub={t("social.summary.newPatternsSub")}
          />
        ) : (
          <KpiCard label={t("social.summary.newPatterns")} value="—" sub={t("social.summary.newPatternsNone")} />
        )}
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        <span>{data.methodNote}</span>
      </div>
    </div>
  );
}

export function SocialLegend() {
  const { t } = useT();
  return (
    <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <Users className="size-3.5" /> {t("social.legend.node")}
      </span>
      <span className="flex items-center gap-1.5">
        <Link2 className="size-3.5" /> {t("social.legend.edge")}
      </span>
      <span className="flex items-center gap-1.5">
        <Network className="size-3.5" /> {t("social.legend.thickness")}
      </span>
      <span className="flex items-center gap-1.5">
        <Sparkles className="size-3.5" /> {t("social.legend.caveat")}
      </span>
    </div>
  );
}

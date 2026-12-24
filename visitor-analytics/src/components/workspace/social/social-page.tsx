"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Search, Share2, Grid3x3, Users } from "lucide-react";
import { useResolvedRange } from "@/lib/use-range";
import { fetchSocial, qk } from "@/lib/api";
import { useWorkspace } from "@/store/workspace";
import { StateView, ChartSkeleton, DashboardLoading } from "../shared";
import { SocialSummary, SocialLegend } from "./social-summary";
import { CohortSummaryCard } from "./cohort-summary";
import { NetworkGraph } from "./network-graph";
import { MatrixView } from "./matrix-view";
import { PairsList } from "./pairs-list";
import { GroupsBoard } from "./groups-board";
import { ClusterGraph } from "./cluster-graph";
import type { SocialView } from "@/lib/types";
import { useT } from "@/lib/i18n/use-t";
import { useI18n } from "@/lib/i18n/store";

export function SocialPage() {
  const { t } = useT();
  const locale = useI18n((s) => s.locale);
  const { venueId, from, to } = useResolvedRange();
  const openGuest = useWorkspace((s) => s.openGuest);
  const openPair = useWorkspace((s) => s.openPair);
  const socialView = useWorkspace((s) => s.socialView);
  const setSocialView = useWorkspace((s) => s.setSocialView);
  const [search, setSearch] = React.useState("");

  const enabled = !!venueId && !!from && !!to;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: venueId ? qk.social(venueId, from, to, locale) : ["social", "empty"],
    queryFn: () => fetchSocial(venueId!, { from, to }, locale),
    enabled,
  });

  const highlightId = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q || !data) return null;
    const match = data.nodes.find(
      (n) => n.name.toLowerCase().includes(q) || n.refCode.toLowerCase().includes(q),
    );
    return match?.id ?? null;
  }, [search, data]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t("social.title")}</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("social.subtitle")}</p>
        </div>
      </div>

      {isError && !data ? (
        <StateView
          kind="error"
          message={t("misc.error")}
          action={
            <button onClick={() => refetch()} className="text-sm font-medium text-[var(--brand)] hover:underline">
              {t("guests.retry")}
            </button>
          }
        />
      ) : isLoading || !data ? (
        <div className="space-y-4">
          <DashboardLoading title={t("misc.loadingSocial")} />
          <div aria-hidden className="space-y-4">
            <ChartSkeleton className="h-24" />
            <ChartSkeleton className="h-[460px]" />
          </div>
        </div>
      ) : (
        <>
          <SocialSummary data={data} />

          {data.cohorts.length > 0 ? <CohortSummaryCard cohorts={data.cohorts} /> : null}

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div data-tour="social-views" className="inline-flex">
            <ToggleGroup
              type="single"
              value={socialView}
              onValueChange={(v) => {
                if (v) setSocialView(v as SocialView);
              }}
              className="rounded-lg border border-border/70 bg-background p-0.5"
            >
              <ToggleGroupItem
                value="groups"
                className="gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium data-[state=on]:bg-[var(--brand)] data-[state=on]:text-[var(--brand-foreground)]"
              >
                <Users className="size-3.5" /> {t("social.controls.groups")}
              </ToggleGroupItem>
              <ToggleGroupItem
                value="graph"
                className="gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium data-[state=on]:bg-[var(--brand)] data-[state=on]:text-[var(--brand-foreground)]"
              >
                <Share2 className="size-3.5" /> {t("social.controls.graph")}
              </ToggleGroupItem>
              <ToggleGroupItem
                value="matrix"
                className="gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium data-[state=on]:bg-[var(--brand)] data-[state=on]:text-[var(--brand-foreground)]"
              >
                <Grid3x3 className="size-3.5" /> {t("social.controls.matrix")}
              </ToggleGroupItem>
            </ToggleGroup>
            </div>

            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("social.controls.findGuest")}
                className="h-9 pl-9"
                aria-label={t("social.controls.findGuest")}
              />
            </div>
          </div>

          {socialView === "groups" ? (
            <GroupsBoard companies={data.companies ?? []} search={search} onGuest={(id) => openGuest(id)} />
          ) : socialView === "graph" && (data.companies?.length ?? 0) > 0 ? (
            <Card className="p-2">
              <ClusterGraph
                companies={data.companies}
                search={search}
                onNodeClick={(id) => openGuest(id)}
              />
            </Card>
          ) : data.edges.length === 0 ? (
            <Card className="p-0">
              <StateView
                kind="empty"
                message={data.hasEnoughHistory ? t("social.empty.noPatterns") : t("social.empty.noHistory")}
              />
              <div className="px-4 pb-4 text-center">
                <p className="text-xs text-muted-foreground">{t("social.empty.hint")}</p>
              </div>
            </Card>
          ) : socialView === "graph" ? (
            <Card className="p-2">
              <NetworkGraph
                nodes={data.nodes}
                edges={data.edges}
                highlightId={highlightId}
                onNodeClick={(id) => openGuest(id)}
                onEdgeClick={(a, b) => openPair(a, b)}
              />
            </Card>
          ) : (
            <Card className="p-2">
              <MatrixView
                nodes={data.nodes}
                cells={data.matrix}
                filterText={search}
                onCellClick={(a, b) => openPair(a, b)}
              />
            </Card>
          )}

          {socialView === "matrix" && data.edges.length > 0 ? (
            <PairsList nodes={data.nodes} edges={data.edges} onPairClick={(a, b) => openPair(a, b)} />
          ) : null}

          {socialView === "matrix" || (socialView === "graph" && (data.companies?.length ?? 0) === 0) ? (
            <SocialLegend />
          ) : null}
        </>
      )}
    </div>
  );
}

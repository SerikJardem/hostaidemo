"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  List as ListIcon,
  Map as MapIcon,
} from "lucide-react";
import { useResolvedRange } from "@/lib/use-range";
import { fetchGuests, fetchGuestMap, qk } from "@/lib/api";
import { formatCompactDate, formatCompactDateTime } from "@/lib/date";
import { GUEST_LIST_FILTERS, GUEST_TAG_EMOJI } from "@/lib/guest-tags";
import type { GuestListFilter, GuestListRow, GuestSort, GuestTagId } from "@/lib/types";
import { useWorkspace } from "@/store/workspace";
import { GuestAvatar, StateView, ChartSkeleton, DashboardLoading } from "../shared";
import { BubbleMap } from "./bubble-map";
import { useT } from "@/lib/i18n/use-t";
import { useI18n } from "@/lib/i18n/store";
import { cn } from "@/lib/utils";

const SORT_KEYS: { value: GuestSort; key: string }[] = [
  { value: "visits_desc", key: "guests.sort.visits_desc" },
  { value: "visits_asc", key: "guests.sort.visits_asc" },
  { value: "last_visit_desc", key: "guests.sort.last_visit_desc" },
  { value: "last_visit_asc", key: "guests.sort.last_visit_asc" },
];

/** Primary CIS filters shown as chips; the rest stay in overflow select if needed. */
const PRIMARY_FILTERS: GuestListFilter[] = [
  "all",
  "new",
  "returning",
  "frequent",
  "employee",
  "daytime",
  "evening",
  "night",
  "pair",
  "family",
  "lapsed",
  "no_etalon",
  "male",
  "female",
];

const PAGE_SIZE = 20;

export function GuestsPage() {
  const { t } = useT();
  const locale = useI18n((s) => s.locale);
  const { venueId, from, to } = useResolvedRange();
  const openGuest = useWorkspace((s) => s.openGuest);
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<GuestSort>("visits_desc");
  const [filter, setFilter] = React.useState<GuestListFilter>("all");
  const [page, setPage] = React.useState(1);
  const [view, setView] = React.useState<"list" | "map">("list");

  const [debouncedQ, setDebouncedQ] = React.useState("");
  React.useEffect(() => {
    const tt = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(tt);
  }, [q]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedQ, sort, filter, venueId, from, to]);

  const enabled = !!venueId && !!from && !!to;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: venueId
      ? qk.guests(venueId, from, to, debouncedQ, sort, filter, page, locale)
      : ["guests", "empty"],
    queryFn: () =>
      fetchGuests({
        venueId: venueId!,
        range: { from, to },
        q: debouncedQ,
        sort,
        filter,
        page,
        pageSize: PAGE_SIZE,
        locale,
      }),
    enabled: enabled && view === "list",
  });

  const mapQuery = useQuery({
    queryKey: venueId ? qk.guestMap(venueId, from, to, locale) : ["guestMap", "empty"],
    queryFn: () => fetchGuestMap(venueId!, { from, to }, locale),
    enabled: enabled && view === "map",
  });

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const counts = data?.counts ?? {};

  const viewToggle = (
    <div
      className={cn(
        "flex shrink-0 items-center rounded-lg border border-border/70 bg-background p-0.5",
        view === "map" && "ml-auto",
      )}
      data-tour="guest-views"
    >
      <button
        type="button"
        onClick={() => setView("list")}
        aria-pressed={view === "list"}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition",
          view === "list"
            ? "bg-[var(--brand)] text-[var(--brand-foreground)]"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <ListIcon className="size-3.5" /> {t("guests.list")}
      </button>
      <button
        type="button"
        onClick={() => setView("map")}
        aria-pressed={view === "map"}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition",
          view === "map"
            ? "bg-[var(--brand)] text-[var(--brand-foreground)]"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <MapIcon className="size-3.5" /> {t("guests.mapFull")}
      </button>
    </div>
  );

  return (
    <div className="space-y-3" data-tour="guest-list">
      <div className="flex flex-wrap items-center gap-2">
        {view === "list" ? (
          <>
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("guests.searchPlaceholder")}
                className="h-9 pl-9"
                aria-label={t("guests.title")}
              />
            </div>
            <Select value={sort} onValueChange={(v) => setSort(v as GuestSort)}>
              <SelectTrigger className="h-9 w-[190px]" aria-label={t("guests.sort.visits_desc")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_KEYS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {t(o.key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        ) : null}
        {viewToggle}
      </div>

      {view === "map" ? (
        <MapViewSection
          loading={mapQuery.isLoading}
          isError={mapQuery.isError}
          points={mapQuery.data ?? []}
          onRetry={() => mapQuery.refetch()}
          onGuestClick={openGuest}
          onBackToList={() => setView("list")}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            {PRIMARY_FILTERS.map((f) => {
              const count = counts[f];
              const active = filter === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition",
                    active
                      ? "border-[var(--brand)] bg-[var(--brand)]/10 text-[var(--brand)]"
                      : "border-border/70 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  {t(`guests.filters.${f}`)}
                  {typeof count === "number" ? (
                    <span className="tabular-nums opacity-70">{count}</span>
                  ) : null}
                </button>
              );
            })}
            {!PRIMARY_FILTERS.includes(filter) ? (
              <Select
                value={filter}
                onValueChange={(v) => setFilter(v as GuestListFilter)}
              >
                <SelectTrigger className="h-7 w-auto gap-1 rounded-full px-2.5 text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GUEST_LIST_FILTERS.filter((f) => !PRIMARY_FILTERS.includes(f)).map((f) => (
                    <SelectItem key={f} value={f}>
                      {t(`guests.filters.${f}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{total > 0 ? t("guests.found", { n: total }) : t("guests.noneByFilter")}</span>
            {total > 0 ? <span>{t("guests.pageOf", { page, total: totalPages })}</span> : null}
          </div>

          {isError ? (
            <StateView
              kind="error"
              message={t("guests.errorList")}
              action={
                <Button size="sm" variant="outline" onClick={() => refetch()}>
                  {t("guests.retry")}
                </Button>
              }
            />
          ) : isLoading || !data ? (
            <div className="space-y-3">
              <DashboardLoading title={t("misc.loadingGuests")} />
              <GuestListSkeleton />
            </div>
          ) : data.rows.length === 0 ? (
            <StateView
              kind="empty"
              message={debouncedQ ? t("guests.emptyQuery") : t("guests.emptyPeriod")}
            />
          ) : (
            <Card className="overflow-hidden p-0">
              <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1.1fr)_minmax(0,1fr)_4.5rem_4.5rem_3.5rem] gap-2 border-b border-border/60 bg-muted/30 px-3 py-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground md:grid">
                <span>{t("guests.title")}</span>
                <span>{t("guests.tagsCol")}</span>
                <span>{t("guests.commentCol")}</span>
                <span className="text-right">{t("guests.visitsCol")}</span>
                <span className="text-right">{t("guests.createdCol")}</span>
                <span className="text-right">{t("guests.etalonsCol")}</span>
              </div>
              <div className="divide-y divide-border/60">
                {data.rows.map((g) => (
                  <GuestListRowButton key={g.id} guest={g} onOpen={() => openGuest(g.id)} />
                ))}
              </div>
            </Card>
          )}

          {total > PAGE_SIZE ? (
            <div className="flex items-center justify-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" />
                {t("guests.pagination.prev")}
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums">
                {page} / {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {t("guests.pagination.next")}
                <ChevronRight className="size-4" />
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function GuestListRowButton({
  guest: g,
  onOpen,
}: {
  guest: GuestListRow;
  onOpen: () => void;
}) {
  const { t } = useT();
  const noEtalon = g.etalonCount <= 0;
  const genderLabel =
    g.gender === "male" ? t("guests.demoMale") : g.gender === "female" ? t("guests.demoFemale") : null;
  const demoBits = [genderLabel, g.ageRange].filter(Boolean).join(" · ");

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "grid w-full grid-cols-1 items-center gap-2 px-3 py-2 text-left transition hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.1fr)_minmax(0,1fr)_4.5rem_4.5rem_3.5rem]",
        noEtalon && "bg-orange-50/50 dark:bg-orange-950/20",
        g.isEmployee && "bg-emerald-50/40 dark:bg-emerald-950/15",
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <GuestAvatar name={g.name} photoUrl={g.photoUrl} refCode={g.refCode} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-sm font-medium">{g.name}</span>
            <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
              {t("guests.lastWas")} {formatCompactDateTime(g.lastVisit)}
            </span>
          </div>
          {demoBits ? (
            <div className="truncate text-[10px] text-muted-foreground/80">{demoBits}</div>
          ) : null}
        </div>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {g.tags.slice(0, 4).map((tag) => (
          <TagChip key={tag} tag={tag} />
        ))}
      </div>

      <div
        className="min-w-0 truncate text-[11px] text-muted-foreground"
        title={g.comment || undefined}
      >
        {g.comment || "—"}
      </div>

      <div className="text-right text-sm font-medium tabular-nums">{g.visitCount}</div>
      <div className="text-right text-[11px] tabular-nums text-muted-foreground">
        {formatCompactDate(g.createdAt)}
      </div>
      <div
        className={cn(
          "text-right text-sm tabular-nums",
          noEtalon ? "font-semibold text-orange-600 dark:text-orange-400" : "text-muted-foreground",
        )}
      >
        {g.etalonCount}
      </div>
    </button>
  );
}

function TagChip({ tag }: { tag: GuestTagId }) {
  const { t } = useT();
  const emoji = GUEST_TAG_EMOJI[tag];
  const label = t(`guests.tags.${tag}`);
  return (
    <span
      title={label}
      className={cn(
        "inline-flex max-w-full items-center gap-0.5 truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium",
        tag === "employee" && "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
        tag === "no_etalon" && "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200",
        tag === "upscale" && "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
        tag === "downscale" && "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200",
        tag === "new" && "bg-[var(--brand)]/10 text-[var(--brand)]",
        !["employee", "no_etalon", "upscale", "downscale", "new"].includes(tag) &&
          "bg-muted text-muted-foreground",
      )}
    >
      <span aria-hidden>{emoji}</span>
      <span className="truncate">{label}</span>
    </span>
  );
}

function GuestListSkeleton() {
  return (
    <Card className="divide-y divide-border/60 p-0">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-2">
          <div className="size-9 animate-pulse rounded-full bg-muted" />
          <div className="h-3 w-36 animate-pulse rounded bg-muted" />
          <div className="ml-auto h-3 w-16 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </Card>
  );
}

function MapViewSection({
  loading,
  isError,
  points,
  onRetry,
  onGuestClick,
  onBackToList,
}: {
  loading: boolean;
  isError: boolean;
  points: import("@/lib/types").GuestMapPoint[];
  onRetry: () => void;
  onGuestClick: (id: string) => void;
  onBackToList: () => void;
}) {
  const { t } = useT();
  if (isError) {
    return (
      <StateView
        kind="error"
        message={t("guests.errorMap")}
        action={
          <Button size="sm" variant="outline" onClick={onRetry}>
            {t("guests.retry")}
          </Button>
        }
      />
    );
  }
  if (loading) {
    return <ChartSkeleton className="h-[460px]" />;
  }
  if (points.length === 0) {
    return <StateView kind="empty" message={t("guests.emptyMap")} />;
  }
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{t("guests.mapFull")}</p>
        <Button size="sm" variant="ghost" onClick={onBackToList}>
          ← {t("guests.list")}
        </Button>
      </div>
      <Card className="p-2">
        <BubbleMap points={points} onGuestClick={onGuestClick} />
      </Card>
      <p className="text-xs text-muted-foreground">{t("guests.mapIntro")}</p>
    </div>
  );
}

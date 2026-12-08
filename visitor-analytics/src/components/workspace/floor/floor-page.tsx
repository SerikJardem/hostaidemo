"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { enUS, ru } from "date-fns/locale";
import { Search } from "lucide-react";
import { BASE_PATH } from "@/lib/config";
import { fetchFloor, lookupFloorGuest, qk, resolveFloorPair } from "@/lib/api";
import { useI18n } from "@/lib/i18n/store";
import { useT } from "@/lib/i18n/use-t";
import { useWorkspace } from "@/store/workspace";
import type { FloorEvent, FloorOutcome, FloorPerson, FloorSection } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { StateView } from "../shared";

const SECTIONS: FloorSection[] = ["arrivals", "team", "alike", "find"];

const OUTCOME_KEY: Record<FloorOutcome, string> = {
  known: "floor.known",
  new: "floor.newGuest",
  team: "floor.teamMember",
  familiar: "floor.familiar",
  unclear: "floor.unclear",
  seen: "floor.seen",
};

function photoSrc(venueId: string, person: FloorPerson): string | undefined {
  if (!person.has_face || !person.user_id) return undefined;
  return `${BASE_PATH}/api/guests/${encodeURIComponent(person.user_id)}/photo?venueId=${encodeURIComponent(venueId)}`;
}

function eventSrc(venueId: string, event: FloorEvent): string | undefined {
  if (!event.has_image || !event.event_id) return undefined;
  return `${BASE_PATH}/api/floor/events/${encodeURIComponent(event.event_id)}?venueId=${encodeURIComponent(venueId)}`;
}

function personName(person: { display_name: string }, unnamed: string): string {
  return person.display_name.trim() || unnamed;
}

function FloorImage({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  if (!src || failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-[var(--brand-soft)] text-sm font-medium text-[var(--brand)]",
          className,
        )}
        aria-hidden
      >
        {alt.slice(0, 1).toUpperCase()}
      </div>
    );
  }
  return (
    <>
      <button
        type="button"
        className={cn("block overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
        onClick={() => setOpen(true)}
      >
        <img src={src} alt={alt} className="size-full object-cover" onError={() => setFailed(true)} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md overflow-hidden p-2">
          <DialogTitle className="sr-only">{alt}</DialogTitle>
          <img src={src} alt={alt} className="max-h-[70vh] w-full rounded-lg object-contain" />
        </DialogContent>
      </Dialog>
    </>
  );
}

function outcomeClass(outcome: FloorOutcome): string {
  if (outcome === "known" || outcome === "team") return "bg-[var(--good)]/15 text-[var(--good)]";
  if (outcome === "new" || outcome === "familiar") return "bg-[var(--brand)]/15 text-[var(--brand)]";
  return "bg-muted text-muted-foreground";
}

export function FloorPage() {
  const { t } = useT();
  const locale = useI18n((s) => s.locale);
  const venueId = useWorkspace((s) => s.venueId);
  const [section, setSection] = React.useState<FloorSection>("arrivals");
  const [query, setQuery] = React.useState("");
  const [submitted, setSubmitted] = React.useState("");
  const [confirmId, setConfirmId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState("");
  const qc = useQueryClient();

  const floor = useQuery({
    queryKey: venueId ? qk.floor(venueId) : ["floor", "empty"],
    queryFn: () => fetchFloor(venueId!),
    enabled: !!venueId,
  });

  const found = useQuery({
    queryKey: ["floor-lookup", venueId, submitted],
    queryFn: () => lookupFloorGuest(venueId!, submitted),
    enabled: !!venueId && submitted.length >= 2,
  });

  const resolve = useMutation({
    mutationFn: ({ pairId, same }: { pairId: string; same: boolean }) =>
      resolveFloorPair(venueId!, pairId, same),
    onSuccess: async (_data, vars) => {
      setConfirmId(null);
      setNotice(vars.same ? t("floor.savedSame") : t("floor.savedDifferent"));
      if (venueId) await qc.invalidateQueries({ queryKey: qk.floor(venueId) });
    },
  });

  const when = (ts: number | null) => {
    if (!ts) return "";
    return format(new Date(ts * 1000), "d MMM, HH:mm", { locale: locale === "ru" ? ru : enUS });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{t("floor.title")}</h1>
        <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">{t("floor.subtitle")}</p>
      </div>

      <div role="tablist" aria-label={t("floor.title")} className="flex gap-1 overflow-x-auto rounded-xl border border-border/70 bg-card p-1">
        {SECTIONS.map((id) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(id)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-[var(--brand)] text-[var(--brand-foreground)] shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t(`floor.${id}`)}
            </button>
          );
        })}
      </div>

      {floor.isError ? (
        <StateView
          kind="error"
          action={
            <button type="button" className="text-sm font-medium text-[var(--brand)]" onClick={() => floor.refetch()}>
              {t("floor.retry")}
            </button>
          }
        />
      ) : floor.isLoading || !floor.data ? (
        <StateView kind="loading" />
      ) : (
        <>
          {section === "arrivals" ? (
            floor.data.events.length === 0 ? (
              <StateView kind="empty" message={t("floor.emptyArrivals")} />
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {floor.data.events.map((event) => {
                  const name = personName(event, t("floor.unnamed"));
                  return (
                    <li key={event.event_id} className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
                      <FloorImage
                        src={eventSrc(venueId || "", event)}
                        alt={name}
                        className="aspect-[3/4] w-full"
                      />
                      <div className="space-y-1.5 p-3">
                        <div className="truncate text-sm font-medium">{name}</div>
                        <div className="text-xs text-muted-foreground">{when(event.ts)}</div>
                        {event.place ? <div className="truncate text-xs text-muted-foreground">{event.place}</div> : null}
                        <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium", outcomeClass(event.outcome))}>
                          {t(OUTCOME_KEY[event.outcome] || "floor.seen")}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )
          ) : null}

          {section === "team" ? (
            floor.data.staff.length === 0 ? (
              <StateView kind="empty" message={t("floor.emptyTeam")} />
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {floor.data.staff.map((person) => {
                  const name = personName(person, t("floor.unnamed"));
                  return (
                    <li key={person.user_id} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-3 shadow-sm">
                      <FloorImage src={photoSrc(venueId || "", person)} alt={name} className="size-14 shrink-0 rounded-full" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{name}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">{person.short_key}</div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )
          ) : null}

          {section === "alike" ? (
            <div className="space-y-3">
              {notice ? <p className="text-sm text-[var(--good)]">{notice}</p> : null}
              {floor.data.pairs.items.length === 0 ? (
                <StateView kind="empty" message={t("floor.emptyAlike")} />
              ) : (
                <ul className="grid gap-3 lg:grid-cols-2">
                  {floor.data.pairs.items.map((pair) => {
                    const left = personName(pair.user_a, t("floor.unnamed"));
                    const right = personName(pair.user_b, t("floor.unnamed"));
                    const confirming = confirmId === pair.pair_id;
                    return (
                      <li key={pair.pair_id} className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
                        <p className="mb-3 text-sm font-medium">{t("floor.question")}</p>
                        <div className="grid grid-cols-2 gap-3">
                          {[pair.user_a, pair.user_b].map((person) => {
                            const name = personName(person, t("floor.unnamed"));
                            return (
                              <div key={person.user_id} className="min-w-0">
                                <FloorImage
                                  src={photoSrc(venueId || "", person)}
                                  alt={name}
                                  className="aspect-square w-full rounded-xl"
                                />
                                <div className="mt-2 truncate text-sm font-medium">{name}</div>
                              </div>
                            );
                          })}
                        </div>
                        {confirming ? (
                          <div className="mt-4 space-y-2">
                            <p className="text-xs text-muted-foreground">{t("floor.confirmHint")}</p>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                className="bg-[var(--brand)] text-[var(--brand-foreground)] hover:bg-[var(--brand)]/90"
                                disabled={resolve.isPending}
                                onClick={() => resolve.mutate({ pairId: pair.pair_id, same: true })}
                              >
                                {t("floor.confirm")}
                              </Button>
                              <Button type="button" variant="outline" onClick={() => setConfirmId(null)}>
                                {t("floor.cancel")}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-4 flex flex-wrap gap-2">
                            <Button
                              type="button"
                              className="bg-[var(--brand)] text-[var(--brand-foreground)] hover:bg-[var(--brand)]/90"
                              onClick={() => setConfirmId(pair.pair_id)}
                            >
                              {t("floor.same")}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={resolve.isPending}
                              onClick={() => resolve.mutate({ pairId: pair.pair_id, same: false })}
                            >
                              {t("floor.different")}
                            </Button>
                          </div>
                        )}
                        <span className="sr-only">{left} / {right}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {floor.data.pairs.total > floor.data.pairs.items.length ? (
                <p className="text-xs text-muted-foreground">
                  {floor.data.pairs.items.length} / {floor.data.pairs.total}
                </p>
              ) : null}
            </div>
          ) : null}

          {section === "find" ? (
            <form
              className="max-w-xl space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                setSubmitted(query.trim());
              }}
            >
              <p className="text-sm text-muted-foreground">{t("floor.findHint")}</p>
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t("floor.findPlaceholder")}
                    className="pl-9"
                    aria-label={t("floor.find")}
                    autoComplete="off"
                  />
                </div>
                <Button type="submit" className="bg-[var(--brand)] text-[var(--brand-foreground)] hover:bg-[var(--brand)]/90">
                  {t("floor.findAction")}
                </Button>
              </div>
              {!submitted ? (
                <p className="text-sm text-muted-foreground">{t("floor.findStart")}</p>
              ) : found.isLoading ? (
                <StateView kind="loading" />
              ) : found.isError || !found.data ? (
                <StateView kind="empty" message={t("floor.findEmpty")} />
              ) : (
                <div className="flex items-center gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
                  <FloorImage
                    src={photoSrc(venueId || "", found.data)}
                    alt={personName(found.data, t("floor.unnamed"))}
                    className="size-20 rounded-2xl"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-base font-medium">{personName(found.data, t("floor.unnamed"))}</div>
                    <div className="mt-1 font-mono text-xs text-muted-foreground">{found.data.short_key}</div>
                    <div className="mt-2">
                      <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium", found.data.role === "employee" ? outcomeClass("team") : outcomeClass("known"))}>
                        {found.data.role === "employee" ? t("floor.teamMember") : t("floor.known")}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </form>
          ) : null}
        </>
      )}
    </div>
  );
}

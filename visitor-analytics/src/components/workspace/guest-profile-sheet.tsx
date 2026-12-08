"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  CalendarClock,
  CalendarRange,
  Clock3,
  UserPlus,
  Briefcase,
  Sparkles,
} from "lucide-react";
import { useWorkspace } from "@/store/workspace";
import { useResolvedRange } from "@/lib/use-range";
import { fetchGuestProfile, setEmployee, qk } from "@/lib/api";
import { formatRelativeDays, formatDate, formatTime } from "@/lib/date";
import { GuestAvatar, InsightChip, StateView } from "./shared";
import { toast } from "sonner";
import { useT } from "@/lib/i18n/use-t";
import { useI18n } from "@/lib/i18n/store";

export function GuestProfileSheet() {
  const { t } = useT();
  const locale = useI18n((s) => s.locale);
  const { selectedGuestId, profileOpen, closeGuest } = useWorkspace();
  const { from, to } = useResolvedRange();
  const qc = useQueryClient();

  const enabled = !!selectedGuestId && profileOpen && !!from && !!to;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: selectedGuestId ? qk.profile(selectedGuestId, from, to, locale) : ["profile", "empty"],
    queryFn: () => fetchGuestProfile(selectedGuestId!, { from, to }, locale),
    enabled,
  });

  const [toggling, setToggling] = React.useState(false);
  const onToggleEmployee = async () => {
    if (!data) return;
    setToggling(true);
    try {
      await setEmployee(data.id, !data.isEmployee, locale);
      toast.success(data.isEmployee ? t("profile.employeeUnmarked") : t("profile.employeeMarked"));
      await qc.invalidateQueries({ queryKey: ["overview"] });
      await qc.invalidateQueries({ queryKey: ["guests"] });
      await qc.invalidateQueries({ queryKey: ["social"] });
      await qc.invalidateQueries({ queryKey: ["profile", data.id] });
    } catch {
      toast.error(t("profile.employeeError"));
    } finally {
      setToggling(false);
    }
  };

  const showEmployeeFooter = !!data && !isLoading && !isError;

  return (
    <Sheet open={profileOpen} onOpenChange={(o) => !o && closeGuest()}>
      <SheetContent
        side="right"
        className="flex h-dvh max-h-dvh w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
      >
        <SheetHeader className="shrink-0 border-b border-border/60 px-5 pt-5 pb-4 pr-12">
          {data ? (
            <div className="flex items-start gap-3">
              <GuestAvatar name={data.name} photoUrl={data.photoUrl} refCode={data.refCode} className="size-12" />
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-base leading-tight">{data.name}</SheetTitle>
                <SheetDescription className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono">{data.refCode}</span>
                  <span>·</span>
                  <span className="truncate">{data.venueName}</span>
                </SheetDescription>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {data.isEmployee ? (
                    <Badge className="bg-muted text-muted-foreground">
                      <Briefcase className="mr-1 size-3" /> {t("profile.employee")}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-border text-muted-foreground">
                      {t("profile.visitor")}
                    </Badge>
                  )}
                  {data.isNew ? (
                    <Badge className="bg-[var(--brand)]/10 text-[var(--brand)]">
                      <UserPlus className="mr-1 size-3" /> {t("profile.newGuest")}
                    </Badge>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <>
              <SheetTitle className="text-base">{t("profile.title")}</SheetTitle>
              <SheetDescription>{t("profile.subtitle")}</SheetDescription>
            </>
          )}
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          <div className="px-5 py-4">
            {isLoading ? <ProfileSkeleton /> : null}
            {!isLoading && isError ? (
              <StateView kind="error" message={t("misc.error")}>
                <Button size="sm" variant="outline" onClick={() => refetch()}>
                  {t("guests.retry")}
                </Button>
              </StateView>
            ) : null}
            {!isLoading && !isError && data ? (
              <div className="space-y-5">
                <div className="grid grid-cols-3 gap-2">
                  <Metric label={t("profile.metrics.visitsPeriod")} value={data.visitCount} />
                  <Metric label={t("profile.metrics.totalVisits")} value={data.totalVisitCount} />
                  <Metric label={t("profile.metrics.lastVisit")} value={formatRelativeDays(data.lastVisit, locale) ?? "—"} />
                </div>

                {data.insights.length > 0 ? (
                  <section className="space-y-2">
                    <SectionTitle icon={Sparkles}>{t("profile.sections.insights")}</SectionTitle>
                    <div className="space-y-1.5">
                      {data.insights.map((ins, i) => (
                        <InsightChip key={i} tone={ins.tone}>
                          {ins.text}
                        </InsightChip>
                      ))}
                    </div>
                  </section>
                ) : null}

                <section className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                  <CalendarRange className="size-3.5 shrink-0" />
                  <span>
                    {t("profile.firstSeen")}:{" "}
                    <span className="font-medium text-foreground">{formatDate(data.firstSeenAt, locale)}</span>
                  </span>
                </section>

                <div className="grid gap-4 sm:grid-cols-2">
                  {data.topWeekdays.length > 0 ? (
                    <section className="space-y-2">
                      <SectionTitle icon={CalendarClock}>{t("profile.sections.typicalDays")}</SectionTitle>
                      <div className="space-y-1">
                        {data.topWeekdays.map((w) => (
                          <div key={w.label} className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{w.label}</span>
                            <span className="font-medium tabular-nums">{w.count} {t("guests.visitsAbbr")}</span>
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : null}
                  {data.topHours.length > 0 ? (
                    <section className="space-y-2">
                      <SectionTitle icon={Clock3}>{t("profile.sections.typicalTime")}</SectionTitle>
                      <div className="space-y-1">
                        {data.topHours.map((h) => (
                          <div key={h.label} className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{h.label}</span>
                            <span className="font-medium tabular-nums">{h.count} {t("guests.visitsAbbr")}</span>
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : null}
                </div>

                {data.timeline.length > 0 ? (
                  <section className="space-y-2">
                    <SectionTitle icon={CalendarClock}>{t("profile.sections.recentVisits")}</SectionTitle>
                    <div className="max-h-48 space-y-1 overflow-y-auto scroll-thin pr-1">
                      {data.timeline.map((v) => (
                        <div key={v.id} className="flex items-center justify-between rounded-md border border-border/40 px-2.5 py-1.5 text-sm">
                          <span className="text-muted-foreground">{formatDate(v.enteredAt, locale)}</span>
                          <span className="font-medium tabular-nums">{formatTime(v.enteredAt)}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            ) : null}
          </div>
        </ScrollArea>

        {showEmployeeFooter && data ? (
          <SheetFooter className="shrink-0 gap-2 border-t border-border/60 bg-background px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Briefcase className="size-3.5" />
              {t("profile.sections.classification")}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {data.isEmployee
                ? data.employeeSetBy
                  ? t("profile.employeeNote", {
                      by: data.employeeSetBy,
                      when: data.employeeSetAt ? ` · ${formatRelativeDays(data.employeeSetAt, locale)}` : "",
                    })
                  : t("profile.employee")
                : t("profile.employeePrompt")}
            </p>
            <Button
              size="sm"
              variant={data.isEmployee ? "outline" : "default"}
              onClick={onToggleEmployee}
              disabled={toggling}
              className="w-full"
            >
              <Briefcase className="mr-1.5 size-3.5" />
              {data.isEmployee ? t("profile.unmarkEmployee") : t("profile.markEmployee")}
            </Button>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border/60 bg-card px-3 py-2">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Sparkles; children: React.ReactNode }) {
  return (
    <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      <Icon className="size-3.5" />
      {children}
    </h4>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

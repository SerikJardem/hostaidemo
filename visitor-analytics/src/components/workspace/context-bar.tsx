"use client";

import * as React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { CalendarDays, MapPin, Check } from "lucide-react";
import { useWorkspace } from "@/store/workspace";
import { resolveRange, rangeLabel, toIsoDate, fromIsoDate } from "@/lib/date";
import { useT } from "@/lib/i18n/use-t";
import type { Venue, DateRangePreset } from "@/lib/types";
import { cn } from "@/lib/utils";
import { IS_LIVE } from "@/lib/config";

const PRESET_KEYS: { value: DateRangePreset; key: string }[] = [
  { value: "7d", key: "context.dateRange.7d" },
  { value: "30d", key: "context.dateRange.30d" },
  { value: "90d", key: "context.dateRange.90d" },
];

export function ContextBar({
  venues,
  lockVenue = false,
}: {
  venues: Venue[];
  /** Live owner mode: single venue, no switcher. */
  lockVenue?: boolean;
}) {
  const { t, locale } = useT();
  const { venueId, setVenue, preset, setPreset, customFrom, customTo, setCustomRange } = useWorkspace();
  const range = resolveRange(preset, customFrom, customTo);
  const current = venues.find((v) => v.id === venueId) ?? venues[0];

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:gap-3">
      <div className="flex items-center gap-2">
        <MapPin className="size-4 text-muted-foreground" />
        {lockVenue ? (
          <div className="flex h-9 min-w-[160px] items-center rounded-md border border-border/70 bg-background px-3 text-sm font-medium">
            {current?.name ?? t("context.venueLabel")}
          </div>
        ) : (
          <Select value={venueId ?? undefined} onValueChange={setVenue}>
            <SelectTrigger className="h-9 w-[200px] gap-2" aria-label={t("context.venueLabel")}>
              <SelectValue placeholder={t("context.venueLabel")} />
            </SelectTrigger>
            <SelectContent>
              {venues.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  <span className="font-medium">{v.name}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="hidden h-6 w-px bg-border sm:block" />

      <div data-tour="dates" className="inline-flex">
        <ToggleGroup
          type="single"
          value={preset === "custom" ? "custom" : preset}
          onValueChange={(v) => {
            if (v) setPreset(v as DateRangePreset);
          }}
          className="rounded-lg border border-border/70 bg-background p-0.5"
        >
          {PRESET_KEYS.map((p) => (
            <ToggleGroupItem
              key={p.value}
              value={p.value}
              className="h-8 rounded-md px-3 text-xs font-medium data-[state=on]:bg-[var(--brand)] data-[state=on]:text-[var(--brand-foreground)]"
            >
              {t(p.key)}
            </ToggleGroupItem>
          ))}
          <CustomRangeToggle
            active={preset === "custom"}
            from={range.from}
            to={range.to}
            onApply={(f, t2) => setCustomRange(f, t2)}
          />
        </ToggleGroup>
      </div>

      <div className="ml-auto flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
        {!IS_LIVE ? (
          <span
            className="rounded-md border border-[var(--brand)]/25 bg-[var(--brand)]/8 px-2 py-0.5 text-[11px] font-medium text-[var(--brand)]"
            title={t("context.demoDataHint")}
          >
            {t("context.demoDataBadge")}
          </span>
        ) : null}
        <CalendarDays className="size-3.5" />
        <span className="tabular-nums">{rangeLabel(range.from, range.to, locale)}</span>
      </div>
    </div>
  );
}

function CustomRangeToggle({
  active,
  from,
  to,
  onApply,
}: {
  active: boolean;
  from: string;
  to: string;
  onApply: (from: string, to: string) => void;
}) {
  const { t, locale } = useT();
  const [open, setOpen] = React.useState(false);
  const [a, setA] = React.useState(from);
  const [b, setB] = React.useState(to);

  React.useEffect(() => {
    if (open) {
      setA(from);
      setB(to);
    }
  }, [open, from, to]);

  const apply = () => {
    const fa = fromIsoDate(a);
    const fb = fromIsoDate(b);
    if (fa > fb) {
      onApply(toIsoDate(fb), toIsoDate(fa));
    } else {
      onApply(toIsoDate(fa), toIsoDate(fb));
    }
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <ToggleGroupItem
          value="custom"
          className={cn(
            "h-8 rounded-md px-3 text-xs font-medium",
            active && "bg-[var(--brand)] text-[var(--brand-foreground)]",
          )}
        >
          {t("context.dateRange.custom")}
        </ToggleGroupItem>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="start">
        <div className="space-y-2">
          <label className="block text-xs font-medium text-muted-foreground">{t("context.rangeStart")}</label>
          <input
            type="date"
            value={a}
            onChange={(e) => setA(e.target.value)}
            className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
          />
          <label className="block pt-1 text-xs font-medium text-muted-foreground">{t("context.rangeEnd")}</label>
          <input
            type="date"
            value={b}
            onChange={(e) => setB(e.target.value)}
            className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
          />
          <Button size="sm" className="mt-2 w-full" onClick={apply}>
            <Check className="mr-1 size-3.5" /> {t("context.apply")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

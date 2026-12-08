"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, CloudSun } from "lucide-react";
import { fetchTrafficWeather, qk } from "@/lib/api";
import { useT } from "@/lib/i18n/use-t";
import { joinTrafficContext } from "@/lib/traffic-context";
import type { TrendPoint } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TrendChart, type TrafficLayers } from "./trend-chart";

const OFF: TrafficLayers = { weather: false, events: false };

function useLayerFlag(key: string): [boolean, () => void] {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    try {
      setOn(localStorage.getItem(key) === "1");
    } catch {
      /* ignore */
    }
  }, [key]);
  const toggle = React.useCallback(() => {
    setOn((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(key, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, [key]);
  return [on, toggle];
}

export function TrafficLayersChart({
  venueId,
  from,
  to,
  points,
  granularity,
}: {
  venueId: string;
  from: string;
  to: string;
  points: TrendPoint[];
  granularity: "hour" | "day" | "week";
}) {
  const { t, locale } = useT();
  const lang = locale === "en" ? "en" : "ru";
  const [weatherOn, toggleWeather] = useLayerFlag("hostai-layer-weather");
  const [eventsOn, toggleEvents] = useLayerFlag("hostai-layer-events");
  const hourly = granularity === "hour";
  const layers: TrafficLayers = hourly ? OFF : { weather: weatherOn, events: eventsOn };

  const weatherQuery = useQuery({
    queryKey: qk.trafficWeather(venueId, from, to, lang),
    queryFn: () => fetchTrafficWeather(venueId, { from, to }, lang),
    enabled: weatherOn && !hourly && !!venueId,
    staleTime: 30 * 60_000,
  });

  const joined = React.useMemo(
    () => joinTrafficContext(points, weatherQuery.data?.weather ?? null, from, to, granularity, lang),
    [points, weatherQuery.data, from, to, granularity, lang],
  );

  const weatherMissing =
    layers.weather && weatherQuery.isFetched && !weatherQuery.isFetching && !weatherQuery.data?.weather;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <LayerButton
          on={weatherOn}
          disabled={hourly}
          onClick={toggleWeather}
          icon={<CloudSun className="size-3.5" />}
          label={t("overview.charts.layers.weather")}
        />
        <LayerButton
          on={eventsOn}
          disabled={hourly}
          onClick={toggleEvents}
          icon={<CalendarDays className="size-3.5" />}
          label={t("overview.charts.layers.events")}
        />
        {weatherQuery.data?.city ? (
          <span className="ml-auto text-[11px] text-muted-foreground">{weatherQuery.data.city}</span>
        ) : null}
      </div>
      {hourly ? (
        <p className="text-[11px] text-muted-foreground">{t("overview.charts.layers.hourNote")}</p>
      ) : weatherMissing ? (
        <p className="text-[11px] leading-snug text-muted-foreground">{t("overview.charts.layers.weatherMissing")}</p>
      ) : null}
      <TrendChart points={joined} granularity={granularity} layers={layers} />
    </div>
  );
}

function LayerButton({
  on,
  disabled,
  onClick,
  icon,
  label,
}: {
  on: boolean;
  disabled: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition",
        on
          ? "border-[var(--brand)] bg-[var(--brand)]/10 text-foreground"
          : "border-border/80 text-muted-foreground hover:text-foreground",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

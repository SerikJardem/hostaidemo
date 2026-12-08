"use client";

import * as React from "react";
import { Area, Brush, ComposedChart, Customized, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { formatTrendTick } from "@/lib/date";
import { useI18n } from "@/lib/i18n/store";
import { useT } from "@/lib/i18n/use-t";
import type { CalendarEvent } from "@/lib/city-calendar";
import type { JoinedTrendPoint } from "@/lib/traffic-context";
import type { WeatherKind } from "@/lib/types";

const chartConfig: ChartConfig = {
  current: { label: "Current", color: "var(--info)" },
};

export interface TrafficLayers {
  weather: boolean;
  events: boolean;
}

type TrendRow = JoinedTrendPoint & { label: string };

interface EventTip {
  x: number;
  y: number;
  label: string;
  events: CalendarEvent[];
}

export function TrendChart({
  points,
  granularity,
  layers,
}: {
  points: JoinedTrendPoint[];
  granularity: "hour" | "day" | "week";
  layers: TrafficLayers;
}) {
  const locale = useI18n((s) => s.locale);
  const { t } = useT();
  const [eventTip, setEventTip] = React.useState<EventTip | null>(null);

  const data: TrendRow[] = points.map((p) => ({
    ...p,
    label: formatTrendTick(p.date, locale, granularity),
  }));
  const showWeather = layers.weather && points.some((p) => p.tempC != null);
  const showEvents = layers.events && points.some((p) => p.events.length > 0);
  const isHourly = granularity === "hour";
  // Weather sits in a fixed top band, so turning it on does not shift the plot or the dates.
  const weatherBand = isHourly ? 0 : 32;
  const eventBand = !isHourly && showEvents ? 16 : 0;
  const tickHeight = (isHourly ? 50 : 28) + eventBand;

  return (
    <div className="relative">
      <ChartContainer config={chartConfig} className="aspect-[16/7] h-72 w-full">
        <ComposedChart data={data} margin={{ left: 4, right: 12, top: weatherBand, bottom: isHourly ? 28 : 4 }}>
          <defs>
            <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-current)" stopOpacity={0.38} />
              <stop offset="100%" stopColor="var(--color-current)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={eventBand}
            tick={{ fontSize: isHourly ? 9 : 10, fill: "var(--muted-foreground)" }}
            minTickGap={isHourly ? 40 : 28}
            interval="preserveStartEnd"
            angle={isHourly ? -35 : 0}
            textAnchor={isHourly ? "end" : "middle"}
            height={tickHeight}
          />
          <YAxis
            yAxisId="visits"
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={28}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          />
          <Tooltip
            content={(props) => (
              <TrendTooltipBody
                active={props.active}
                payload={props.payload as Array<{ payload?: TrendRow }>}
                layers={layers}
                showWeather={showWeather}
                visitsLabel={t("overview.kpi.uniqueGuests")}
                prevLabel={t("overview.charts.prevPeriod")}
                precipLabel={(n) => t("overview.charts.layers.precip", { n })}
              />
            )}
          />
          <Area
            yAxisId="visits"
            type="monotone"
            dataKey="current"
            stroke="var(--color-current)"
            strokeWidth={2.5}
            fill="url(#trendFill)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
          {weatherBand > 0 || eventBand > 0 ? (
            <Customized
              component={(props) => (
                <DayMarks
                  xAxisMap={(props as MarkChartProps).xAxisMap}
                  offset={(props as MarkChartProps).offset}
                  data={data}
                  showWeather={showWeather}
                  showEvents={showEvents}
                  onEvent={setEventTip}
                />
              )}
            />
          ) : null}
          <Brush
            dataKey="label"
            height={isHourly ? 22 : 0}
            stroke="var(--info)"
            fill="var(--muted)"
            travellerWidth={10}
            tickFormatter={() => ""}
          />
        </ComposedChart>
      </ChartContainer>
      {eventTip ? (
        <div
          className="pointer-events-none fixed z-50 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-lg border border-border/70 bg-popover px-2.5 py-2 text-xs shadow-md"
          style={{ left: eventTip.x, top: eventTip.y - 6 }}
        >
          <div className="font-medium">{eventTip.label}</div>
          <ul className="mt-1 space-y-0.5 text-foreground/90">
            {eventTip.events.map((event) => (
              <li key={event.title}>{event.title}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

interface MarkChartProps {
  xAxisMap?: Record<string, { scale?: ((value: string) => number) & { bandwidth?: () => number } }>;
  offset?: { top: number; height: number };
}

function DayMarks({
  xAxisMap,
  offset,
  data,
  showWeather,
  showEvents,
  onEvent,
}: MarkChartProps & {
  data: TrendRow[];
  showWeather: boolean;
  showEvents: boolean;
  onEvent: (tip: EventTip | null) => void;
}) {
  const axis = xAxisMap && Object.values(xAxisMap)[0];
  const scale = axis?.scale;
  if (!scale || !offset) return null;
  const bandwidth = scale.bandwidth?.() ?? 0;
  const centers = data
    .map((row) => scale(row.label))
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => a - b);
  let gap = Infinity;
  for (let i = 1; i < centers.length; i++) gap = Math.min(gap, centers[i] - centers[i - 1]);
  if (!Number.isFinite(gap) || gap <= 0) gap = 28;
  const step = gap >= 36 ? 1 : Math.max(1, Math.ceil(36 / gap));
  const weatherY = 9;
  const eventY = offset.top + offset.height + 8;

  return (
    <g>
      {data.map((row, index) => {
        const raw = scale(row.label);
        if (!Number.isFinite(raw)) return null;
        const x = raw + bandwidth / 2;
        const weatherHere = showWeather && row.tempC != null && (index % step === 0 || row.events.length > 0);
        const eventHere = showEvents && row.events.length > 0;
        if (!weatherHere && !eventHere) return null;
        return (
          <g key={row.date}>
            {weatherHere ? (
              <WeatherMark x={x} y={weatherY} temp={row.tempC!} kind={row.kind} summary={row.summary} />
            ) : null}
            {eventHere ? (
              <g
                style={{ cursor: "pointer" }}
                onMouseEnter={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  onEvent({
                    x: box.left + box.width / 2,
                    y: box.top,
                    label: row.label,
                    events: row.events,
                  });
                }}
                onMouseLeave={() => onEvent(null)}
              >
                <circle
                  cx={x}
                  cy={eventY}
                  r={7}
                  fill="var(--brand)"
                />
                <text
                  x={x}
                  y={eventY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--brand-foreground)"
                  fontSize={9}
                  fontWeight={700}
                >
                  {row.events.length}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

function WeatherMark({
  x,
  y,
  temp,
  kind,
  summary,
}: {
  x: number;
  y: number;
  temp: number;
  kind: WeatherKind | null;
  summary: string;
}) {
  const resolved = kind ?? kindFromSummary(summary);
  return (
    <g>
      <WeatherIcon kind={resolved} x={x - 13} y={y} />
      <text
        x={x - 1}
        y={y}
        textAnchor="start"
        dominantBaseline="central"
        fill="var(--muted-foreground)"
        fontSize={10}
        fontWeight={600}
      >
        {`${Math.round(temp)}°`}
      </text>
    </g>
  );
}

function kindFromSummary(summary: string): WeatherKind | null {
  const text = summary.toLowerCase();
  if (text.includes("снег") || text.includes("snow")) return "snow";
  if (text.includes("дожд") || text.includes("rain")) return "rain";
  if (text.includes("гроз") || text.includes("storm")) return "storm";
  if (text.includes("туман") || text.includes("fog")) return "fog";
  if (text.includes("ясн") || text.includes("clear")) return "clear";
  if (text.includes("облач") || text.includes("cloud")) return "cloud";
  if (text.includes("перемен") || text.includes("mixed")) return "mixed";
  return null;
}

function WeatherIcon({ kind, x, y }: { kind: WeatherKind | null; x: number; y: number }) {
  const color = "var(--muted-foreground)";
  if (kind === "rain") {
    return (
      <g transform={`translate(${x - 5} ${y - 5})`} fill="none" stroke={color} strokeWidth={1.2} strokeLinecap="round">
        <path d="M2 5.5h7a2.2 2.2 0 0 0 0-4.4 3 3 0 0 0-5.7-.4A2 2 0 0 0 2 5.5z" />
        <path d="M3.5 7.2v2.2M6.2 7.2v2.2M8.6 7.6v1.6" />
      </g>
    );
  }
  if (kind === "snow") {
    return (
      <g transform={`translate(${x} ${y})`} stroke={color} strokeWidth={1.1} strokeLinecap="round">
        <path d="M0-4.5v9M-4-2.2 4 2.2M-4 2.2 4-2.2" />
      </g>
    );
  }
  if (kind === "storm") {
    return (
      <g transform={`translate(${x - 4} ${y - 5})`} fill={color}>
        <path d="M5 0 1.2 5.2h2.4L2 10l5.2-6H4.6z" />
      </g>
    );
  }
  if (kind === "clear") {
    return (
      <g transform={`translate(${x} ${y})`} stroke={color} strokeWidth={1.1} strokeLinecap="round" fill="none">
        <circle r={2.2} />
        <path d="M0-4.4v1.3M0 3.1v1.3M-4.4 0h1.3M3.1 0h1.3M-3.1-3.1  -2.2-2.2M2.2 2.2l.9.9M-3.1 3.1l.9-.9M2.2-2.2l.9-.9" />
      </g>
    );
  }
  if (kind === "fog") {
    return (
      <g transform={`translate(${x} ${y})`} stroke={color} strokeWidth={1.2} strokeLinecap="round">
        <path d="M-4.5-2h9M-5 0h10M-4.5 2h9" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x - 5} ${y - 3})`} fill="none" stroke={color} strokeWidth={1.2} strokeLinecap="round">
      <path d="M1.5 5.2h7.2a2.3 2.3 0 0 0 .2-4.6 3.1 3.1 0 0 0-6-.3 2.1 2.1 0 0 0-1.4 4.9z" />
    </g>
  );
}

function TrendTooltipBody({
  active,
  payload,
  layers,
  showWeather,
  visitsLabel,
  prevLabel,
  precipLabel,
}: {
  active?: boolean;
  payload?: Array<{ payload?: TrendRow }>;
  layers: TrafficLayers;
  showWeather: boolean;
  visitsLabel: string;
  prevLabel: string;
  precipLabel: (n: number) => string;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-lg border border-border/70 bg-popover px-2.5 py-2 text-xs shadow-md">
      <div className="font-medium">{row.label}</div>
      <div className="mt-1 tabular-nums text-foreground">
        {visitsLabel}: {row.current}
      </div>
      {row.previous != null ? (
        <div className="tabular-nums text-muted-foreground">
          {prevLabel}: {row.previous}
        </div>
      ) : null}
      {showWeather && row.tempC != null ? (
        <div className="mt-1 text-muted-foreground">
          {row.summary ? `${row.summary}, ` : ""}
          {Math.round(row.tempC)}°
          {row.precipMm != null && row.precipMm > 0 ? ` · ${precipLabel(row.precipMm)}` : ""}
        </div>
      ) : null}
      {layers.events && row.events.length > 0 ? (
        <div className="mt-1 text-foreground">{row.events.map((event) => event.title).join(", ")}</div>
      ) : null}
    </div>
  );
}

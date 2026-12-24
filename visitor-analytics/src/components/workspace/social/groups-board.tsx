"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { BASE_PATH } from "@/lib/config";
import { formatDate, weekdayLabel } from "@/lib/date";
import { useT } from "@/lib/i18n/use-t";
import type { ArrivalCompany, CompanyMember, Locale } from "@/lib/types";
import { cn } from "@/lib/utils";

type SizeFilter = "all" | "3" | "4" | "5";
type SortKey = "recent" | "largest" | "connector";

function photoSrc(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http") || url.startsWith(BASE_PATH)) return url;
  return `${BASE_PATH}${url.startsWith("/") ? url : `/${url}`}`;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (!parts[0]) return "?";
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : (parts[0][0] + parts[1][0]).toUpperCase();
}

function nightLabel(date: string, locale: Locale): string {
  return `${weekdayLabel(date, locale)} ${formatDate(date, locale)}`;
}

/** Hub is obvious inside the company; venue-wide reach still keeps a rare guest smaller than a regular connector. */
function portraitPx(member: CompanyMember, company: ArrivalCompany, venueMax: number): number {
  const reaches = company.members.map((m) => m.reach);
  const groupMax = Math.max(...reaches);
  const groupMin = Math.min(...reaches);
  const groupT = groupMax === groupMin ? 0.42 : (member.reach - groupMin) / (groupMax - groupMin);
  const venueT = venueMax <= 0 ? 0 : member.reach / venueMax;
  return Math.round(28 + (groupT * 0.75 + venueT * 0.25) * 36);
}

function Portrait({
  member,
  px,
  connector,
  focused,
}: {
  member: CompanyMember;
  px: number;
  connector: boolean;
  focused: boolean;
}) {
  const [broken, setBroken] = React.useState(false);
  const src = broken ? null : photoSrc(member.photoUrl);
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-[11px] font-semibold text-foreground",
        connector || focused ? "ring-2 ring-[var(--brand)]" : "ring-1 ring-border",
      )}
      style={{ width: px, height: px }}
    >
      {src ? (
        <img src={src} alt="" className="size-full object-cover" onError={() => setBroken(true)} />
      ) : (
        initials(member.name)
      )}
    </span>
  );
}

export function GroupsBoard({
  companies,
  search,
  onGuest,
}: {
  companies: ArrivalCompany[];
  search: string;
  onGuest: (id: string) => void;
}) {
  const { t, locale } = useT();
  const [size, setSize] = React.useState<SizeFilter>("all");
  const [sort, setSort] = React.useState<SortKey>("recent");
  const [hubId, setHubId] = React.useState<string | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [shown, setShown] = React.useState(12);

  const venueMax = Math.max(1, ...companies.flatMap((company) => company.members.map((member) => member.reach)));

  const hubs = React.useMemo(() => {
    const byId = new Map<string, CompanyMember>();
    for (const company of companies) {
      for (const member of company.members) {
        const prev = byId.get(member.id);
        if (!prev || member.reach > prev.reach) byId.set(member.id, member);
      }
    }
    const people = [...byId.values()];
    const repeated = people.filter((member) => member.companies >= 2);
    const pool = repeated.length > 0 ? repeated : people;
    return pool.sort((a, b) => b.reach - a.reach || b.companies - a.companies || a.name.localeCompare(b.name)).slice(0, 8);
  }, [companies]);

  const hubReach = hubs.map((hub) => hub.reach);
  const hubMax = Math.max(1, ...hubReach);
  const hubMin = hubReach.length ? Math.min(...hubReach) : 0;

  const visible = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    let list = companies;
    if (size === "3") list = list.filter((company) => company.members.length === 3);
    else if (size === "4") list = list.filter((company) => company.members.length === 4);
    else if (size === "5") list = list.filter((company) => company.members.length >= 5);
    if (hubId) list = list.filter((company) => company.members.some((member) => member.id === hubId));
    if (query) {
      list = list.filter((company) =>
        company.members.some(
          (member) => member.name.toLowerCase().includes(query) || member.refCode.toLowerCase().includes(query),
        ),
      );
    }
    const sorted = [...list];
    if (sort === "largest") {
      sorted.sort((a, b) => b.members.length - a.members.length || (b.dates[0] ?? "").localeCompare(a.dates[0] ?? ""));
    } else if (sort === "connector") {
      sorted.sort((a, b) => (b.members[0]?.reach ?? 0) - (a.members[0]?.reach ?? 0) || b.members.length - a.members.length);
    }
    return sorted;
  }, [companies, size, hubId, search, sort]);

  React.useEffect(() => {
    setShown(12);
  }, [size, hubId, search, sort]);

  const selected = visible.find((company) => company.id === selectedId) ?? null;
  const page = visible.slice(0, shown);

  if (companies.length === 0) {
    return (
      <Card className="px-4 py-10 text-center">
        <p className="text-sm font-medium">{t("social.companies.empty")}</p>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted-foreground">{t("social.companies.emptyHint")}</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="mb-3">
          <h2 className="text-sm font-semibold">{t("social.companies.hubs")}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("social.companies.hubsSub")}</p>
        </div>
        <div className="flex gap-4 overflow-x-auto pb-1">
          {hubs.map((hub) => {
            const active = hubId === hub.id;
            const tReach = hubMax === hubMin ? 0.55 : (hub.reach - hubMin) / (hubMax - hubMin);
            const px = Math.round(40 + tReach * 28);
            return (
              <div
                key={hub.id}
                className={cn(
                  "flex w-[5.5rem] shrink-0 flex-col items-center gap-1 rounded-xl px-1 py-2",
                  active && "bg-[var(--brand)]/10",
                )}
              >
                <button
                  type="button"
                  onClick={() => onGuest(hub.id)}
                  className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={t("social.companies.openProfile", { name: hub.name })}
                >
                  <Portrait member={hub} px={px} connector={hub.companies >= 2} focused={active} />
                </button>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setHubId(active ? null : hub.id);
                    setSelectedId(null);
                  }}
                  className="w-full rounded-md text-center hover:bg-muted/60"
                >
                  <span className="block truncate text-[11px] leading-tight">{hub.name}</span>
                  <span className="text-[10px] tabular-nums text-muted-foreground">
                    {t("social.companies.withPeople", { n: hub.reach })}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
        {hubId ? (
          <button
            type="button"
            onClick={() => setHubId(null)}
            className="mt-2 text-xs font-medium text-[var(--brand)] hover:underline"
          >
            {t("social.companies.clearHub")}
          </button>
        ) : null}
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        {(["all", "3", "4", "5"] as const).map((key) => (
          <FilterChip key={key} active={size === key} onClick={() => setSize(key)}>
            {t(`social.companies.filter${key === "all" ? "All" : key}`)}
          </FilterChip>
        ))}
        <span className="mx-1 hidden h-4 w-px bg-border sm:block" />
        {(["recent", "largest", "connector"] as const).map((key) => (
          <FilterChip key={key} active={sort === key} onClick={() => setSort(key)}>
            {t(`social.companies.sort${key === "recent" ? "Recent" : key === "largest" ? "Largest" : "Connector"}`)}
          </FilterChip>
        ))}
      </div>

      {selected ? (
        <CompanyInspector
          company={selected}
          venueMax={venueMax}
          focusedId={hubId}
          onGuest={onGuest}
          onClose={() => setSelectedId(null)}
        />
      ) : null}

      {page.length === 0 ? (
        <Card className="px-4 py-8 text-center text-sm text-muted-foreground">{t("social.companies.empty")}</Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {page.map((company) => (
            <CompanyCard
              key={company.id}
              company={company}
              venueMax={venueMax}
              selected={selectedId === company.id}
              focusedId={hubId}
              onSelect={() => setSelectedId(company.id === selectedId ? null : company.id)}
              onGuest={onGuest}
            />
          ))}
        </div>
      )}

      {shown < visible.length ? (
        <div className="text-center">
          <button
            type="button"
            onClick={() => setShown((count) => count + 12)}
            className="text-sm font-medium text-[var(--brand)] hover:underline"
          >
            {t("social.companies.showMore")}
            <span className="ml-1 tabular-nums text-muted-foreground">
              {shown}/{visible.length}
            </span>
          </button>
        </div>
      ) : null}

      <p className="text-xs leading-relaxed text-muted-foreground">{t("social.companies.note")}</p>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium",
        active
          ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--brand-foreground)]"
          : "border-border/70 bg-background text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function CompanyCard({
  company,
  venueMax,
  selected,
  focusedId,
  onSelect,
  onGuest,
}: {
  company: ArrivalCompany;
  venueMax: number;
  selected: boolean;
  focusedId: string | null;
  onSelect: () => void;
  onGuest: (id: string) => void;
}) {
  const { t, locale } = useT();
  const newest = company.dates[0];
  return (
    <Card
      className={cn(
        "cursor-pointer p-3 transition hover:border-[var(--brand)]/40",
        selected && "border-[var(--brand)] ring-1 ring-[var(--brand)]",
      )}
      onClick={onSelect}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{newest ? nightLabel(newest, locale) : "—"}</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {t("social.companies.span", { n: company.spanSeconds })}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge variant="outline" className="font-mono text-[11px]">
            {t("social.companies.size", { n: company.members.length })}
          </Badge>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onSelect();
            }}
            className="text-[11px] font-medium text-[var(--brand)] hover:underline"
          >
            {t("social.companies.details")}
          </button>
          {company.dates.length > 1 ? (
            <Badge className="bg-[var(--brand)]/15 text-[10px] text-[var(--brand)] hover:bg-[var(--brand)]/15">
              {t("social.companies.returned")} · {t("social.companies.nights", { n: company.dates.length })}
            </Badge>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-center gap-x-2 gap-y-3">
        {company.members.map((member) => (
          <button
            key={member.id}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onGuest(member.id);
            }}
            className="flex max-w-[5.5rem] flex-col items-center gap-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t("social.companies.openProfile", { name: member.name })}
          >
            <Portrait
              member={member}
              px={portraitPx(member, company, venueMax)}
              connector={company.influencerId === member.id}
              focused={focusedId === member.id}
            />
            <span className="w-full truncate text-center text-[11px] leading-tight">{member.name}</span>
          </button>
        ))}
      </div>
      {company.influencerId ? (
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          {t("social.companies.connector")}
          {" · "}
          {company.members[0]?.name}
        </p>
      ) : null}
    </Card>
  );
}

function CompanyInspector({
  company,
  venueMax,
  focusedId,
  onGuest,
  onClose,
}: {
  company: ArrivalCompany;
  venueMax: number;
  focusedId: string | null;
  onGuest: (id: string) => void;
  onClose: () => void;
}) {
  const { t, locale } = useT();
  const hub = company.influencerId ? company.members.find((member) => member.id === company.influencerId) : null;
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">
            {company.dates[0] ? nightLabel(company.dates[0], locale) : "—"}
            <span className="ml-2 font-normal text-muted-foreground">
              {t("social.companies.size", { n: company.members.length })}
            </span>
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {hub
              ? `${t("social.companies.connector")}. ${t("social.companies.reachLine", { n: hub.reach })}`
              : t("social.companies.noConnector")}
          </p>
          {company.dates.length > 1 ? (
            <p className="mt-1 text-[11px] text-muted-foreground">
              {company.dates.map((date) => nightLabel(date, locale)).join(" · ")}
            </p>
          ) : null}
        </div>
        <button type="button" onClick={onClose} className="text-xs text-muted-foreground hover:text-foreground">
          {t("misc.close")}
        </button>
      </div>
      <ul className="space-y-2">
        {company.members.map((member) => {
          const width = Math.max(8, Math.round((member.reach / venueMax) * 100));
          const connector = company.influencerId === member.id;
          return (
            <li key={member.id}>
              <button
                type="button"
                onClick={() => onGuest(member.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-muted/50",
                  focusedId === member.id && "bg-[var(--brand)]/10",
                )}
                aria-label={t("social.companies.openProfile", { name: member.name })}
              >
                <Portrait
                  member={member}
                  px={connector ? 52 : 36}
                  connector={connector}
                  focused={focusedId === member.id}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{member.name}</span>
                    {connector ? (
                      <Badge className="bg-[var(--brand)] text-[10px] text-[var(--brand-foreground)] hover:bg-[var(--brand)]">
                        {t("social.companies.connector")}
                      </Badge>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    {t("social.companies.reachLine", { n: member.reach })}
                    {" · "}
                    {t("social.companies.inCompanies", { n: member.companies })}
                  </span>
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-[var(--brand)]" style={{ width: `${width}%` }} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

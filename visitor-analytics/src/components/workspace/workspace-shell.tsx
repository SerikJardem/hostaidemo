"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useWorkspace } from "@/store/workspace";
import { fetchWorkspace, qk } from "@/lib/api";
import { useT } from "@/lib/i18n/use-t";
import { ContextBar } from "./context-bar";
import { NavTabs } from "./nav-tabs";
import { Sidebar } from "./sidebar";
import { GuestProfileSheet } from "./guest-profile-sheet";
import { PairInsightSheet } from "./pair-insight-sheet";
import { OverviewPage } from "./overview/overview-page";
import { GuestsPage } from "./guests/guests-page";
import { SocialPage } from "./social/social-page";
import { FloorPage } from "./floor/floor-page";
import { ThemeToggle } from "./theme-toggle";
import { LanguageSwitch } from "./language-switch";
import { LocaleSync } from "./locale-sync";
import { SiteTopNav, BrandMark } from "./site-top-nav";
import { TourHints } from "./tour-hints";
import { WorkspaceFetchProgress } from "./fetch-progress";
import { DashboardLoading } from "./shared";
import { cn } from "@/lib/utils";
import { BASE_PATH, DASHBOARD_PATH, PUBLIC_LOGIN_PATH, SHOW_MARKETING_NAV } from "@/lib/config";

const SIDEBAR_KEY = "hostai-analytics-sidebar-collapsed";

export function WorkspaceShell() {
  const { t } = useT();
  const { data, isLoading, isError } = useQuery({
    queryKey: qk.workspace,
    queryFn: fetchWorkspace,
  });
  const venueId = useWorkspace((s) => s.venueId);
  const setVenue = useWorkspace((s) => s.setVenue);
  const page = useWorkspace((s) => s.page);
  const [collapsed, setCollapsed] = React.useState(false);
  const [sidebarReady, setSidebarReady] = React.useState(false);

  React.useEffect(() => {
    if (data && !venueId) setVenue(data.defaultVenueId);
  }, [data, venueId, setVenue]);

  React.useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_KEY) === "1");
    } catch {
      /* ignore */
    }
    setSidebarReady(true);
  }, []);

  const toggleCollapsed = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const ready = data && venueId;
  // Marketing landing nav stays off — demo must match production /analytics chrome.
  const showMarketingNav = SHOW_MARKETING_NAV;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <LocaleSync />
      <WorkspaceFetchProgress />
      {showMarketingNav ? <SiteTopNav /> : null}

      <div className="flex min-h-0 flex-1">
        {/* Left sidebar — desktop, collapsible */}
        <aside
          className={cn(
            "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border/60 bg-card/40 transition-[width] duration-200 ease-out md:flex",
            showMarketingNav && "top-[57px] h-[calc(100vh-57px)]",
            collapsed ? "w-[72px]" : "w-64",
            !sidebarReady && "opacity-0",
          )}
        >
          <div
            className={cn(
              "flex items-center gap-2 border-b border-border/50",
              collapsed ? "justify-center px-2 py-3" : "px-3 py-3",
            )}
          >
            <a
              href={DASHBOARD_PATH || "/"}
              className={cn(
                "flex min-w-0 items-center gap-2.5 hover:opacity-90",
                collapsed && "justify-center",
              )}
            >
              <BrandMark size={collapsed ? 32 : 36} className="shrink-0" />
              {!collapsed ? (
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight">{t("workspace.brand")}</div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    {t("workspace.subtitle")}
                  </div>
                </div>
              ) : null}
            </a>
          </div>

          <div className={cn("flex-1 overflow-y-auto", collapsed ? "px-1.5" : "px-2")}>
            <Sidebar collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
          </div>

          <div
            className={cn(
              "mt-auto space-y-2 border-t border-border/60",
              collapsed ? "px-1.5 py-3" : "px-4 py-3",
            )}
          >
            {!collapsed ? (
              <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-2.5 py-2">
                <span className="flex size-7 items-center justify-center rounded-full bg-[var(--brand)]/15 text-xs font-semibold text-[var(--brand)]">
                  {(data?.owner?.name || t("workspace.managerName")).charAt(0)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium leading-tight">
                    {data?.owner?.name || t("workspace.managerName")}
                  </div>
                  <div className="truncate text-[10px] text-muted-foreground">
                    {data?.owner?.email || t("workspace.managerRole")}
                  </div>
                </div>
                <span className="size-1.5 rounded-full bg-[var(--good)]" title={t("workspace.online")} />
              </div>
            ) : (
              <div className="flex justify-center">
                <span
                  className="flex size-9 items-center justify-center rounded-full bg-[var(--brand)]/15 text-xs font-semibold text-[var(--brand)]"
                  title={`${data?.owner?.name || t("workspace.managerName")} · ${t("workspace.managerRole")}`}
                >
                  {(data?.owner?.name || t("workspace.managerName")).charAt(0)}
                </span>
              </div>
            )}
            {data?.mode === "live" ? (
              <button
                type="button"
                className={cn(
                  "w-full rounded-md border border-border/70 text-[11px] text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                  collapsed ? "px-1 py-2" : "px-2 py-1.5",
                )}
                onClick={async () => {
                  await fetch(`${BASE_PATH}/api/auth/logout`, { method: "POST" });
                  window.location.href = PUBLIC_LOGIN_PATH;
                }}
              >
                {collapsed ? "⎋" : "Выйти"}
              </button>
            ) : null}
            <div
              className={cn(
                "flex items-center gap-1.5",
                collapsed ? "justify-center" : "justify-between",
              )}
            >
              {!collapsed ? (
                <span className="text-[10px] text-muted-foreground">{t("workspace.themeLabel")}</span>
              ) : null}
              <div className={cn("flex items-center gap-1.5", collapsed && "justify-center")}>
                {!collapsed ? <LanguageSwitch className="h-8 px-2" /> : null}
                <ThemeToggle />
              </div>
            </div>
          </div>
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header
            className={cn(
              "sticky z-30 border-b border-border/60 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:static md:top-auto md:z-auto md:border-0 md:bg-transparent md:backdrop-blur-none",
              showMarketingNav ? "top-[57px]" : "top-0",
            )}
          >
            <div className="flex items-center gap-2 px-4 py-2 md:hidden">
              <BrandMark size={28} className="shrink-0" />
              <span className="min-w-0 truncate text-sm font-semibold">
                {t("workspace.brand")} · {t("workspace.subtitle")}
              </span>
              <div className="ml-auto flex items-center gap-1.5">
                <LanguageSwitch className="h-8 px-2" />
                <ThemeToggle />
              </div>
            </div>
            <div className="md:hidden">
              <NavTabs />
            </div>
          </header>

          {ready ? (
            <div className="border-b border-border/60 bg-card/40">
              <ContextBar venues={data.venues} lockVenue={data.mode === "live"} />
            </div>
          ) : null}

          <main className="flex-1">
            {isLoading || !ready ? (
              <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-10">
                <DashboardLoading
                  title={t("workspace.loadingTitle")}
                  hint={t("workspace.loadingHint")}
                />
              </div>
            ) : isError ? (
              <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-muted-foreground">
                {t("workspace.loadingVenues")}
              </div>
            ) : (
              <div className="mx-auto max-w-7xl px-4 py-5">
                {page === "overview" ? <OverviewPage /> : null}
                {page === "guests" ? <GuestsPage /> : null}
                {page === "social" ? <SocialPage /> : null}
                {page === "now" ? <FloorPage /> : null}
              </div>
            )}
          </main>

          <footer className="mt-auto border-t border-border/60 bg-card/40 px-4 py-4 text-center text-xs text-muted-foreground">
            {t("workspace.footer")}
          </footer>
        </div>
      </div>

      <TourHints ready={!!ready} />
      <GuestProfileSheet />
      <PairInsightSheet />
    </div>
  );
}

"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/store/workspace";
import { useT } from "@/lib/i18n/use-t";
import { LayoutDashboard, PanelLeftClose, PanelLeftOpen, Radio, Share2, Users } from "lucide-react";
import type { WorkspacePage } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const NAV: { id: WorkspacePage; labelKey: string; hintKey: string; icon: typeof Users }[] = [
  { id: "overview", labelKey: "nav.overview", hintKey: "nav.overviewHint", icon: LayoutDashboard },
  { id: "guests", labelKey: "nav.guests", hintKey: "nav.guestsHint", icon: Users },
  { id: "social", labelKey: "nav.social", hintKey: "nav.socialHint", icon: Share2 },
  { id: "now", labelKey: "nav.now", hintKey: "nav.nowHint", icon: Radio },
];

type SidebarProps = {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
};

export function Sidebar({ collapsed = false, onToggleCollapse }: SidebarProps) {
  const page = useWorkspace((s) => s.page);
  const setPage = useWorkspace((s) => s.setPage);
  const { t } = useT();

  const collapseLabel = collapsed
    ? t("workspace.sidebarExpand")
    : t("workspace.sidebarCollapse");

  const collapseButton = onToggleCollapse ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
          onClick={onToggleCollapse}
          aria-label={collapseLabel}
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-4" />
          ) : (
            <PanelLeftClose className="size-4" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="right">{collapseLabel}</TooltipContent>
    </Tooltip>
  ) : null;

  return (
    <TooltipProvider delayDuration={200}>
      <nav
        className={cn("flex flex-col gap-1", collapsed ? "items-center px-0" : "")}
        aria-label="navigation"
        data-tour="sections"
      >
        {collapsed ? (
          <div className="flex justify-center pb-1 pt-1">{collapseButton}</div>
        ) : (
          <div className="flex items-center gap-1 px-1 pb-1 pt-2">
            <div className="min-w-0 flex-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
              {t("workspace.sectionsTitle")}
            </div>
            {collapseButton}
          </div>
        )}
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          const label = t(item.labelKey);
          const hint = t(item.hintKey);
          const button = (
            <button
              type="button"
              onClick={() => setPage(item.id)}
              aria-current={active ? "page" : undefined}
              aria-label={label}
              title={collapsed ? `${label} — ${hint}` : undefined}
              className={cn(
                "group relative flex items-center text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                collapsed
                  ? "size-10 justify-center rounded-xl"
                  : "gap-3 rounded-lg px-3 py-2.5",
                active
                  ? "bg-[var(--brand)]/10 text-[var(--brand)]"
                  : "text-foreground/80 hover:bg-muted hover:text-foreground",
              )}
            >
              {active && !collapsed ? (
                <span className="absolute left-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-[var(--brand)]" />
              ) : null}
              {active && collapsed ? (
                <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-r-full bg-[var(--brand)]" />
              ) : null}
              <Icon
                className={cn(
                  "shrink-0",
                  collapsed ? "size-5" : "size-4.5",
                  active ? "text-[var(--brand)]" : "text-muted-foreground",
                )}
              />
              {!collapsed ? (
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-tight">{label}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{hint}</span>
                </span>
              ) : null}
            </button>
          );

          if (!collapsed) {
            return <React.Fragment key={item.id}>{button}</React.Fragment>;
          }

          return (
            <Tooltip key={item.id}>
              <TooltipTrigger asChild>{button}</TooltipTrigger>
              <TooltipContent side="right" className="max-w-[200px]">
                <p className="font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">{hint}</p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </nav>
    </TooltipProvider>
  );
}

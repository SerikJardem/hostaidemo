"use client";

import { cn } from "@/lib/utils";
import { useWorkspace } from "@/store/workspace";
import { useT } from "@/lib/i18n/use-t";
import { LayoutDashboard, Radio, Share2, Users } from "lucide-react";
import type { WorkspacePage } from "@/lib/types";

const TABS: { id: WorkspacePage; labelKey: string; icon: typeof Users }[] = [
  { id: "overview", labelKey: "nav.overview", icon: LayoutDashboard },
  { id: "guests", labelKey: "nav.guests", icon: Users },
  { id: "social", labelKey: "nav.social", icon: Share2 },
  { id: "now", labelKey: "nav.now", icon: Radio },
];

export function NavTabs() {
  const page = useWorkspace((s) => s.page);
  const setPage = useWorkspace((s) => s.setPage);
  const { t } = useT();
  return (
    <div className="flex items-center gap-1 overflow-x-auto px-2 py-1.5" data-tour="sections">
      {TABS.map((item) => {
        const Icon = item.icon;
        const active = page === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setPage(item.id)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-[var(--brand)] text-[var(--brand-foreground)] shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {t(item.labelKey)}
          </button>
        );
      })}
    </div>
  );
}

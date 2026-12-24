"use client";

import * as React from "react";
import { useIsFetching } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

/**
 * Global “still fetching” cue for the dashboard chrome.
 * Shows while any React Query request is in flight (including background prefetch).
 */
export function WorkspaceFetchProgress({ className }: { className?: string }) {
  const { t } = useT();
  const fetching = useIsFetching();
  const active = fetching > 0;
  const [visible, setVisible] = React.useState(false);

  // Avoid flicker on sub-200ms requests; keep visible briefly after last fetch ends.
  React.useEffect(() => {
    if (active) {
      const show = window.setTimeout(() => setVisible(true), 180);
      return () => window.clearTimeout(show);
    }
    if (!visible) return;
    const hide = window.setTimeout(() => setVisible(false), 400);
    return () => window.clearTimeout(hide);
  }, [active, visible]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-2 md:justify-end md:pr-6 md:pt-3",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-border/40">
        <div className="h-full w-1/3 animate-fetch-bar bg-[var(--brand)]" />
      </div>
      <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/95 px-3 py-1.5 text-xs font-medium text-foreground shadow-md backdrop-blur">
        <Loader2 className="size-3.5 animate-spin text-[var(--brand)]" aria-hidden />
        {t("workspace.fetchingLabel")}
      </div>
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";

/**
 * Dynamically import the Plot wrapper so plotly.js is never evaluated on the
 * server. SSR is disabled entirely for this component.
 */
export const Plot = dynamic(
  () => import("./plot").then((m) => m.Plot),
  { ssr: false, loading: () => <PlotFallback /> },
);

function PlotFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <span className="size-5 animate-spin rounded-full border-2 border-muted border-t-foreground" />
    </div>
  );
}

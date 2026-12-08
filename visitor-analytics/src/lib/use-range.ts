"use client";

import { useMemo } from "react";
import { resolveRange } from "@/lib/date";
import { useWorkspace } from "@/store/workspace";

/** Resolves the active venue + date window from the workspace store. */
export function useResolvedRange() {
  const preset = useWorkspace((s) => s.preset);
  const customFrom = useWorkspace((s) => s.customFrom);
  const customTo = useWorkspace((s) => s.customTo);
  const venueId = useWorkspace((s) => s.venueId);
  return useMemo(() => {
    const { from, to } = resolveRange(preset, customFrom, customTo);
    return { venueId, from, to };
  }, [preset, customFrom, customTo, venueId]);
}

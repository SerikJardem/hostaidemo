"use client";

import { create } from "zustand";
import type { DateRangePreset, WorkspacePage, SocialView } from "@/lib/types";

interface WorkspaceState {
  // Context
  venueId: string | null;
  preset: DateRangePreset;
  customFrom?: string;
  customTo?: string;

  // Navigation (single route; we switch the active page in-place)
  page: WorkspacePage;

  // Social sub-view
  socialView: SocialView;

  // Selected guest for the shared profile sheet
  selectedGuestId: string | null;
  profileOpen: boolean;

  // Selected pair for the pair-insight sheet
  selectedPair: { a: string; b: string } | null;
  pairOpen: boolean;

  // Actions
  setVenue: (id: string) => void;
  setPreset: (preset: DateRangePreset) => void;
  setCustomRange: (from: string, to: string) => void;
  setPage: (page: WorkspacePage) => void;
  setSocialView: (view: SocialView) => void;
  openGuest: (id: string) => void;
  closeGuest: () => void;
  openPair: (a: string, b: string) => void;
  closePair: () => void;
}

export const useWorkspace = create<WorkspaceState>((set) => ({
  venueId: null,
  preset: "30d",
  page: "overview",
  socialView: "graph",
  selectedGuestId: null,
  profileOpen: false,
  selectedPair: null,
  pairOpen: false,

  setVenue: (id) => set({ venueId: id }),
  setPreset: (preset) => set({ preset, customFrom: undefined, customTo: undefined }),
  setCustomRange: (from, to) => set({ preset: "custom", customFrom: from, customTo: to }),
  setPage: (page) => set({ page }),
  setSocialView: (view) => set({ socialView: view }),
  openGuest: (id) => set({ selectedGuestId: id, profileOpen: true }),
  closeGuest: () => set({ profileOpen: false }),
  openPair: (a, b) => set({ selectedPair: { a, b }, pairOpen: true }),
  closePair: () => set({ pairOpen: false }),
}));

"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { SimMode } from "@/lib/types";
import type { DemoPhase } from "@/lib/time/demoClock";

/** Tracks whether persisted stores have been rehydrated from localStorage (avoids SSR flashes). */
export const useHydration = create<{ session: boolean; demo: boolean }>(() => ({ session: false, demo: false }));

// ---------------------------------------------------------------- session
export interface SessionUser {
  id: string;
  name: string;
  contact: string; // email or phone used to sign in
  mode: "demo" | "supabase";
}

interface SessionState {
  user: SessionUser | null;
  onboarded: boolean;
  signIn: (user: SessionUser) => void;
  signOut: () => void;
  completeOnboarding: () => void;
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      user: null,
      onboarded: false,
      signIn: (user) => set({ user }),
      signOut: () => set({ user: null, onboarded: false }),
      completeOnboarding: () => set({ onboarded: true }),
    }),
    {
      name: "ht-session",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      onRehydrateStorage: () => () => useHydration.setState({ session: true }),
    },
  ),
);

// ---------------------------------------------------------------- demo controls
interface DemoState {
  phase: DemoPhase;
  phaseSetAt: number;
  /** Cumulative time-warp applied to the demo clock, in ms */
  clockOffsetMs: number;
  forcedOffline: boolean;
  simMode: SimMode;
  /** Who is operating the Captain Console */
  operatorId: string;
  setPhase: (p: DemoPhase) => void;
  warpClock: (ms: number) => void;
  setForcedOffline: (v: boolean) => void;
  setSimMode: (m: SimMode) => void;
  setOperatorId: (id: string) => void;
}

export const useDemo = create<DemoState>()(
  persist(
    (set) => ({
      phase: "pre",
      phaseSetAt: Date.now(),
      clockOffsetMs: 0,
      forcedOffline: false,
      simMode: "normal",
      operatorId: "00000001-0000-4000-8000-000000000010",
      setPhase: (phase) => set({ phase, phaseSetAt: Date.now(), clockOffsetMs: 0 }),
      warpClock: (ms) => set((s) => ({ clockOffsetMs: s.clockOffsetMs + ms })),
      setForcedOffline: (forcedOffline) => set({ forcedOffline }),
      setSimMode: (simMode) => set({ simMode }),
      setOperatorId: (operatorId) => set({ operatorId }),
    }),
    {
      name: "ht-demo",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      onRehydrateStorage: () => () => useHydration.setState({ demo: true }),
    },
  ),
);

// ---------------------------------------------------------------- network
interface NetworkState {
  browserOnline: boolean;
  reachable: boolean;
  connectionType: string;
  lastChecked: number;
}

export const useNetworkStore = create<NetworkState>(() => ({
  browserOnline: true,
  reachable: true,
  connectionType: "unknown",
  lastChecked: 0,
}));

/** Whether the trip has been loaded into IndexedDB and screens can read from it. */
export const useBoot = create<{ ready: boolean; error: string | null }>(() => ({ ready: false, error: null }));

/** Non-hook accessor used by data actions: is the network usable right now? */
export function isOnlineNow(): boolean {
  const n = useNetworkStore.getState();
  return n.browserOnline && n.reachable && !useDemo.getState().forcedOffline;
}

/** Hook: true when the app can talk to the backend. */
export function useIsOnline(): boolean {
  const browserOnline = useNetworkStore((s) => s.browserOnline);
  const reachable = useNetworkStore((s) => s.reachable);
  const forced = useDemo((s) => s.forcedOffline);
  return browserOnline && reachable && !forced;
}

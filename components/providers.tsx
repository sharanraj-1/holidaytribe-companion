"use client";

import { useEffect, useRef } from "react";
import { Toaster, toast } from "sonner";
import { ThemeProvider, useTheme } from "next-themes";
import { useLiveQuery } from "dexie-react-hooks";
import { ensureSeeded } from "@/lib/data/bootstrap";
import { getDb } from "@/lib/offline/db";
import { processSyncQueue } from "@/lib/offline/sync";
import { downloadTripPack } from "@/lib/offline/tripPack";
import { runSimulationTick } from "@/lib/sim/runner";
import { departureInstant } from "@/lib/time/demoClock";
import { isOnlineNow, useBoot, useDemo, useHydration, useIsOnline, useNetworkStore, useSession } from "@/lib/state/stores";
import { errorMessage } from "@/lib/utils";

/**
 * App-wide runtime: rehydrates persisted stores, loads the trip into IndexedDB, watches the
 * network, flushes the sync queue on reconnect, auto-downloads the trip pack (T-24h), and ticks
 * the simulated ops runner. Rendered once in the root layout so every route group shares it.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey="ht-theme">
      <Runtime />
      {children}
      <ThemedToaster />
    </ThemeProvider>
  );
}

/** Sonner toasts follow the active theme (light or dark). */
function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="top-center"
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      richColors
      closeButton
      toastOptions={{ className: "font-sans" }}
      offset={12}
    />
  );
}

function Runtime() {
  const phase = useDemo((s) => s.phase);
  const demoHydrated = useHydration((s) => s.demo);
  const online = useIsOnline();
  const wasOnline = useRef(true);

  // 1. Rehydrate persisted stores (skipHydration avoids SSR/client mismatches)
  useEffect(() => {
    void useSession.persist.rehydrate();
    void useDemo.persist.rehydrate();
  }, []);

  // 2. Load the trip into IndexedDB; re-run when the demo phase changes
  useEffect(() => {
    if (!demoHydrated) return;
    let cancelled = false;
    ensureSeeded(phase)
      .then(() => {
        if (!cancelled) useBoot.setState({ ready: true, error: null });
      })
      .catch((err) => {
        if (!cancelled) useBoot.setState({ ready: false, error: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [phase, demoHydrated]);

  // 3. Network watcher: browser events plus a reachability probe ("wifi but no data")
  useEffect(() => {
    const set = useNetworkStore.setState;
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string; addEventListener?: (t: string, cb: () => void) => void } }).connection;
    set({ browserOnline: navigator.onLine, connectionType: conn?.effectiveType ?? "unknown" });

    const probe = async () => {
      if (!navigator.onLine) return set({ reachable: false, lastChecked: Date.now() });
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch("/api/health", { method: "HEAD", cache: "no-store", signal: controller.signal });
        set({ reachable: res.ok, lastChecked: Date.now() });
      } catch {
        set({ reachable: false, lastChecked: Date.now() });
      } finally {
        clearTimeout(t);
      }
    };

    const onOnline = () => {
      set({ browserOnline: true });
      void probe();
    };
    const onOffline = () => set({ browserOnline: false, reachable: false });
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    conn?.addEventListener?.("change", () => set({ connectionType: conn?.effectiveType ?? "unknown" }));
    void probe();
    const interval = setInterval(probe, 20_000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearInterval(interval);
    };
  }, []);

  // 4. Flush the sync queue whenever we come back online
  useEffect(() => {
    if (online && !wasOnline.current) {
      toast.info("Back online. Sending anything you saved while offline.");
      processSyncQueue()
        .then((r) => {
          if (r.processed > 0) toast.success(`${r.processed} saved item${r.processed === 1 ? "" : "s"} reached our team.`);
          if (r.failed > 0) toast.error(`${r.failed} item${r.failed === 1 ? "" : "s"} could not be sent yet. We will retry.`);
        })
        .catch((e) => toast.error(`Sync failed: ${errorMessage(e)}`));
    } else if (online && useBoot.getState().ready) {
      void processSyncQueue(); // pick up anything left from a previous session
    }
    wasOnline.current = online;
  }, [online]);

  // 5. Simulated ops runner (one tick per second; Web Locks keeps two tabs from doubling up)
  useEffect(() => {
    const tick = () => {
      if (!useBoot.getState().ready) return;
      const run = () => runSimulationTick().catch((e) => console.error("Simulation tick failed", e));
      const locks = (navigator as Navigator & { locks?: { request: (n: string, o: object, cb: (l: unknown) => unknown) => Promise<unknown> } }).locks;
      if (locks) void locks.request("ht-sim-tick", { ifAvailable: true }, (lock) => (lock ? run() : undefined));
      else void run();
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return <AutoTripPack />;
}

/** Auto-download the offline trip pack at T-24h (US-A5). Retries every 2 hours on failure via the next load. */
function AutoTripPack() {
  const ready = useBoot((s) => s.ready);
  const online = useIsOnline();
  const trip = useLiveQuery(async () => (ready ? ((await getDb().trips.toCollection().first()) ?? undefined) : undefined), [ready]);
  const attempted = useRef<string | null>(null);

  useEffect(() => {
    if (!trip || trip.trip_pack_ready || !online || !isOnlineNow()) return;
    const hoursToDeparture = (departureInstant(trip).getTime() - Date.now()) / 3_600_000;
    const phase = useDemo.getState().phase;
    if (phase === "pre" && hoursToDeparture > 24) return;
    if (attempted.current === trip.id) return;
    attempted.current = trip.id;
    downloadTripPack()
      .then(() => toast.success("Trip pack ready. Your day cards and vouchers now work offline."))
      .catch((e) => {
        attempted.current = null;
        toast.warning(`Trip pack download failed: ${errorMessage(e)} We will try again.`);
      });
  }, [trip, online]);

  return null;
}

"use client";

import { useEffect, useState } from "react";
import { CloudOff, RefreshCw, Wifi } from "lucide-react";
import { toast } from "sonner";
import { usePendingSyncCount } from "@/lib/data/hooks";
import { processSyncQueue } from "@/lib/offline/sync";
import { useDemo, useIsOnline } from "@/lib/state/stores";
import { errorMessage } from "@/lib/utils";

/** Offline detection banner + sync status (architecture: OfflineIndicator / SyncStatus). */
export function OfflineBanner() {
  const online = useIsOnline();
  const forced = useDemo((s) => s.forcedOffline);
  const pending = usePendingSyncCount();
  const [syncing, setSyncing] = useState(false);
  const [justBack, setJustBack] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    if (!online) setWasOffline(true);
    else if (wasOffline) {
      setJustBack(true);
      setWasOffline(false);
      const t = setTimeout(() => setJustBack(false), 4000);
      return () => clearTimeout(t);
    }
  }, [online, wasOffline]);

  const syncNow = async () => {
    setSyncing(true);
    try {
      const r = await processSyncQueue();
      if (r.skipped) toast.warning("Still offline. Your changes are safe on this phone.");
      else if (r.failed) toast.error(`${r.failed} item(s) could not be sent. We will retry.`);
      else toast.success("All caught up.");
    } catch (e) {
      toast.error(`Sync failed: ${errorMessage(e)}`);
    } finally {
      setSyncing(false);
    }
  };

  if (!online) {
    return (
      <div role="status" className="flex items-start gap-3 bg-amber-100 dark:bg-amber-500/15 px-4 py-2.5 text-amber-950 dark:text-amber-100">
        <CloudOff className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p className="flex-1 text-xs leading-5">
          <strong>You are offline{forced ? " (simulated)" : ""}.</strong> Your trip pack, day cards, vouchers and emergency contacts still work.
          {pending > 0 ? ` ${pending} change${pending === 1 ? "" : "s"} will send when you reconnect.` : " Anything you do will send when you reconnect."}
        </p>
      </div>
    );
  }
  if (pending > 0) {
    return (
      <div role="status" className="flex items-center gap-3 bg-teal-wash px-4 py-2 text-foreground">
        <RefreshCw className={`size-4 shrink-0 text-teal-ink ${syncing ? "animate-spin" : ""}`} aria-hidden />
        <p className="flex-1 text-xs">
          {pending} saved change{pending === 1 ? "" : "s"} waiting to send.
        </p>
        <button onClick={syncNow} disabled={syncing} className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-teal disabled:opacity-60">
          {syncing ? "Sending" : "Send now"}
        </button>
      </div>
    );
  }
  if (justBack) {
    return (
      <div role="status" className="flex items-center gap-3 bg-teal-wash px-4 py-2 text-foreground">
        <Wifi className="size-4 text-teal-ink" aria-hidden />
        <p className="text-xs font-medium">Back online. Everything is up to date.</p>
      </div>
    );
  }
  return null;
}

"use client";

import { AlarmClock, CheckCircle2, CloudOff, TriangleAlert } from "lucide-react";
import { useTicker } from "@/components/shared/common";
import { getSlaState } from "@/lib/logic/sla";
import { formatCountdown, formatDuration } from "@/lib/time/dates";
import { cn } from "@/lib/utils";
import type { Case } from "@/lib/types";

/** Live SLA countdown for a case (PRD C3/C4). */
export function SlaTimer({ c, className }: { c: Case; className?: string }) {
  const now = useTicker(1000);
  const s = getSlaState(c, now);

  if (s.phase === "queued") {
    return (
      <div className={cn("flex items-start gap-3 rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-4 text-amber-950 dark:text-amber-100", className)}>
        <CloudOff className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div>
          <p className="font-semibold">Not received yet</p>
          <p className="text-sm">This is saved on your phone only. Call or send the SOS SMS, or it will go through automatically when you reconnect.</p>
        </div>
      </div>
    );
  }
  if (s.phase === "done") {
    return (
      <div className={cn("flex items-center gap-3 rounded-2xl border border-teal-ink/30 bg-teal-wash p-4 text-foreground", className)}>
        <CheckCircle2 className="size-5 shrink-0 text-teal-ink" aria-hidden />
        <p className="font-semibold">Resolved</p>
      </div>
    );
  }

  const remaining = s.remainingMs;
  const breached = s.breached;
  return (
    <div
      className={cn(
        "flex items-center gap-4 rounded-2xl border p-4",
        breached ? "border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 text-red-900 dark:text-red-100" : "border-border bg-card text-primary",
        className,
      )}
      role="timer"
      aria-live="off"
    >
      {breached ? <TriangleAlert className="size-6 shrink-0 text-sev-1" aria-hidden /> : <AlarmClock className="size-6 shrink-0 text-teal-ink" aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{s.label}</p>
        <p className="text-xs text-muted-foreground">
          {breached ? "SLA missed. This is being escalated." : s.phase === "first_response" ? "First response SLA" : "Resolution SLA"}
        </p>
      </div>
      {remaining !== null && (
        <p className={cn("tabular font-heading text-3xl font-semibold", breached && "text-sev-1")}>
          {breached ? `+${formatCountdown(-remaining)}` : remaining > 3_600_000 ? formatDuration(remaining) : formatCountdown(remaining)}
        </p>
      )}
    </div>
  );
}

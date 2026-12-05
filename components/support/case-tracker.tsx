"use client";

import { ArrowUpRight, Check, FlaskConical } from "lucide-react";
import { useUsers } from "@/lib/data/hooks";
import { buildTracker } from "@/lib/logic/sla";
import { formatDateTime } from "@/lib/time/dates";
import { cn } from "@/lib/utils";
import type { Case, CaseEvent } from "@/lib/types";

const EVENT_LABEL: Record<CaseEvent["event_type"], string> = {
  created: "Received",
  acknowledged: "Captain on it",
  assigned: "Reassigned",
  update: "Update",
  supplier_contacted: "Supplier contacted",
  escalated: "Escalated",
  resolved: "Fixed",
  closed: "Closed",
  traveller_feedback: "Your feedback",
  sms_sent: "SMS",
  call_made: "Call",
};

/** "We're on it" tracker: Received, Captain on it, Supplier contacted, Fixed (PRD 5e). */
export function CaseTracker({ c, events }: { c: Case; events: CaseEvent[] }) {
  const users = useUsers();
  const ownerName = (id?: string) => (id && users ? users[id]?.full_name : undefined);
  const steps = buildTracker(events, ownerName);
  const sorted = [...events].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const simulated = events.some((e) => e.metadata.simulated);

  const escalations = sorted.filter((e) => e.event_type === "escalated").reverse();

  return (
    <div className="space-y-5">
      {escalations.length > 0 && (
        <div className="space-y-2" aria-label="Escalations">
          {escalations.map((e) => (
            <div key={e.id} className="flex items-start gap-3 rounded-2xl border border-orange-300 dark:border-orange-500/40 bg-orange-50 dark:bg-orange-500/10 p-3.5 text-orange-950 dark:text-orange-100">
              <ArrowUpRight className="mt-0.5 size-5 shrink-0 text-sev-2" aria-hidden />
              <div className="text-sm">
                <p className="font-semibold">Escalated automatically</p>
                <p>{e.description}</p>
                <p className="mt-0.5 text-xs text-orange-900/70 dark:text-orange-100/70">{formatDateTime(e.created_at)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      <ol className="relative space-y-0" aria-label="Case progress">
        {steps.map((s, i) => (
          <li key={s.key} className="relative flex gap-4 pb-6 last:pb-0">
            {i < steps.length - 1 && (
              <span className={cn("absolute left-[15px] top-8 h-[calc(100%-1.5rem)] w-0.5", s.done ? "bg-teal-ink" : "bg-muted")} aria-hidden />
            )}
            {/* Progress is teal: "we're on it" should feel calm and steady, not alarming. Red is reserved for SOS and breaches. */}
            <span
              className={cn(
                "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
                s.done ? "border-teal-ink bg-teal text-ink" : s.current ? "border-teal-ink bg-card text-teal-ink" : "border-border bg-card text-muted-foreground",
              )}
            >
              {s.done ? <Check className="size-4" aria-hidden /> : i + 1}
              {s.current && c.status !== "resolved" && <span className="absolute inset-0 animate-pulse-ring rounded-full border-2 border-teal-ink" aria-hidden />}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className={cn("font-semibold", s.done || s.current ? "text-primary" : "text-muted-foreground")}>{s.label}</p>
              {s.done ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    {s.owner ? `${s.owner} · ` : ""}
                    {s.at ? formatDateTime(s.at) : ""}
                  </p>
                  {s.detail && <p className="mt-1 text-sm leading-5 text-foreground/90">{s.detail}</p>}
                  {s.eta && c.status !== "resolved" && <p className="mt-1 text-xs font-semibold text-teal-ink">Next update: {s.eta}</p>}
                </>
              ) : s.current ? (
                <p className="text-xs text-muted-foreground">In progress</p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      {c.status === "resolved" && c.resolution_note && (
        <div className="rounded-2xl border border-teal-ink/30 bg-teal-wash p-4 text-sm text-foreground">
          <p className="flex items-center gap-1.5 font-semibold text-teal-ink"><Check className="size-4" aria-hidden /> Written resolution</p>
          <p className="mt-1">{c.resolution_note}</p>
          {c.compensation_offered && (
            <p className="mt-2 font-semibold">Compensation: {c.compensation_offered}</p>
          )}
        </div>
      )}

      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold text-primary">Full history ({events.length})</summary>
        <ul className="mt-3 space-y-3">
          {sorted.map((e) => (
            <li key={e.id} className="text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-primary">{EVENT_LABEL[e.event_type]}</span>
                <span className="text-xs text-muted-foreground">{formatDateTime(e.created_at)}</span>
              </div>
              <p className="text-foreground/80">{e.description}</p>
              {e.metadata.simulated && <span className="text-[11px] text-muted-foreground">Simulated ops response</span>}
              {e.metadata.by_console && <span className="text-[11px] text-muted-foreground">Sent from the Captain Console by {e.metadata.operator}</span>}
            </li>
          ))}
        </ul>
      </details>

      {simulated && (
        <p className="flex items-start gap-2 text-[11px] leading-4 text-muted-foreground">
          <FlaskConical className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Prototype: the ops team's responses are simulated. Switch to manual in the Demo panel to drive them from the Captain Console.
        </p>
      )}
    </div>
  );
}

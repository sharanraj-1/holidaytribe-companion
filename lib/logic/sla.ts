import type { Case, CaseEvent } from "@/lib/types";
import { ESCALATION, TRACKER_STEPS } from "./severity";

export interface SlaState {
  phase: "first_response" | "resolution" | "done" | "queued";
  /** Who the clock is waiting on, e.g. "Captain Aastha" */
  waitingOn: string;
  label: string;
  deadlineMs: number | null;
  remainingMs: number | null;
  breached: boolean;
}

const OWNER_BY_LEVEL = ["Captain Aastha", "Duty manager Rohan", "Senior lead Meera"];

export function caseStartMs(c: Pick<Case, "server_received_at" | "created_at">): number {
  return Date.parse(c.server_received_at ?? c.created_at);
}

export function getSlaState(c: Case, nowMs: number): SlaState {
  if (!c.synced || !c.server_received_at) {
    return { phase: "queued", waitingOn: "Connection", label: "Waiting to reach the team", deadlineMs: null, remainingMs: null, breached: false };
  }
  if (c.status === "resolved" || c.status === "closed") {
    return { phase: "done", waitingOn: "", label: "Resolved", deadlineMs: null, remainingMs: null, breached: false };
  }
  const start = caseStartMs(c);

  if (!c.first_responded_at) {
    const waitingOn = OWNER_BY_LEVEL[Math.min(c.escalation_level, 2)];
    let deadline: number | null;
    let label: string;
    if (c.severity === 1 && c.source !== "feedback") {
      if (c.escalation_level === 0) {
        deadline = start + ESCALATION.toDutyManagerAfterS * 1000;
        label = `${waitingOn} must respond. Auto-escalates to the duty manager if not.`;
      } else if (c.escalation_level === 1) {
        deadline = start + ESCALATION.toSeniorLeadAfterS * 1000;
        label = `${waitingOn} must respond. Auto-escalates to the senior lead if not.`;
      } else {
        deadline = null;
        label = `${waitingOn} has been paged. This is the top of the escalation chain.`;
      }
    } else {
      deadline = start + c.sla_first_response_s * 1000;
      label = `${waitingOn} will respond`;
    }
    const remaining = deadline === null ? null : deadline - nowMs;
    return { phase: "first_response", waitingOn, label, deadlineMs: deadline, remainingMs: remaining, breached: remaining !== null && remaining < 0 };
  }

  const deadline = start + c.sla_resolution_s * 1000;
  const remaining = deadline - nowMs;
  const label = c.severity === 1 ? "Written plan due" : c.source === "feedback" ? "Recovery target" : "Resolution target";
  return { phase: "resolution", waitingOn: OWNER_BY_LEVEL[Math.min(c.escalation_level, 2)], label, deadlineMs: deadline, remainingMs: remaining, breached: remaining < 0 };
}

export type TrackerKey = (typeof TRACKER_STEPS)[number]["key"];

export interface TrackerStep {
  key: TrackerKey;
  label: string;
  done: boolean;
  current: boolean;
  at?: string;
  owner?: string;
  detail?: string;
  eta?: string;
}

/** Collapse raw events into the four-step "we're on it" tracker (Received, Captain on it, Supplier contacted, Fixed). */
export function buildTracker(events: CaseEvent[], ownerName: (id?: string) => string | undefined): TrackerStep[] {
  const sorted = [...events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const find = (types: CaseEvent["event_type"][]) => sorted.find((e) => types.includes(e.event_type));
  const lastOf = (types: CaseEvent["event_type"][]) => [...sorted].reverse().find((e) => types.includes(e.event_type));

  const received = find(["created"]);
  const captain = find(["acknowledged", "call_made"]);
  const supplier = find(["supplier_contacted"]);
  const fixed = find(["resolved", "closed"]);
  const lastUpdate = lastOf(["update", "supplier_contacted", "acknowledged", "call_made", "escalated"]);

  const evs: Record<TrackerKey, CaseEvent | undefined> = { received, captain, supplier, fixed };
  const steps: TrackerStep[] = TRACKER_STEPS.map((s) => {
    const e = evs[s.key];
    return {
      key: s.key,
      label: s.label,
      done: Boolean(e),
      current: false,
      at: e?.created_at,
      owner: e ? ownerName(e.actor_id) : undefined,
      detail: e?.description,
      eta: (e?.metadata?.eta as string | undefined) ?? undefined,
    };
  });

  // The "plan" update (Sev-1) attaches to the supplier step detail
  const plan = sorted.find((e) => e.event_type === "update");
  if (plan) {
    const sup = steps.find((s) => s.key === "supplier");
    if (sup) sup.detail = `${sup.detail ?? ""}${sup.detail ? " " : ""}${plan.description}`.trim();
  }
  void lastUpdate;

  const firstPending = steps.findIndex((s) => !s.done);
  if (firstPending !== -1) steps[firstPending].current = true;
  return steps;
}

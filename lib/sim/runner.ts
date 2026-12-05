import { toast } from "sonner";
import { getDb } from "@/lib/offline/db";
import { isOnlineNow } from "@/lib/state/stores";
import { addDays, dateToZoned, daysBetween } from "@/lib/time/dates";
import { totalDays } from "@/lib/time/demoClock";
import { caseStartMs } from "@/lib/logic/sla";
import { ESCALATION } from "@/lib/logic/severity";
import { addCaseEvent, addMessage } from "@/lib/data/caseStore";
import { applyEdit } from "@/lib/data/editApply";
import { tripNow } from "@/lib/data/context";
import { detId } from "@/lib/utils";
import { EDIT_APPLY_DELAY_S } from "@/lib/config";
import type { Case, Trip } from "@/lib/types";
import {
  ESCALATION_TEXT,
  PEOPLE,
  ackDelayS,
  personById,
  personByLevel,
  progressSteps,
  responderLevel,
} from "./caseScript";

/**
 * One simulation tick. Everything is derived from timestamps (not timers) so state catches up
 * correctly after a reload, a closed tab, or a time-warp. Event ids are deterministic, so two
 * tabs ticking at once cannot create duplicates.
 */
let ticking = false;

export async function runSimulationTick(): Promise<void> {
  if (ticking) return;
  ticking = true;
  try {
    const db = getDb();
    const trip = await db.trips.toCollection().first();
    if (!trip) return;

    await deliverBriefs(trip);

    if (!isOnlineNow()) return; // the ops side cannot reach a traveller who is offline
    const now = Date.now();

    const open = await db.cases.where("status").anyOf("open", "acknowledged", "in_progress").toArray();
    for (const c of open) {
      if (c.synced && c.server_received_at) await advanceCase(c, now);
    }
    await advanceEdits(now);
  } finally {
    ticking = false;
  }
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

async function advanceCase(initial: Case, now: number): Promise<void> {
  const db = getDb();
  let c = initial;
  const start = caseStartMs(c);
  const events = await db.caseEvents.where("case_id").equals(c.id).toArray();
  const keys = new Set(events.map((e) => e.metadata.script_key).filter(Boolean) as string[]);

  const patch = async (p: Partial<Case>) => {
    c = { ...c, ...p };
    await db.cases.update(c.id, { ...p, updated_at: iso(now) });
  };

  // 1. Auto-escalation on SLA breach: a system behaviour, so it runs in every mode
  if (!c.first_responded_at) {
    const thresholds: Record<number, number | null> =
      c.severity === 1 && c.source !== "feedback"
        ? { 0: ESCALATION.toDutyManagerAfterS, 1: ESCALATION.toSeniorLeadAfterS }
        : c.severity === 2 && c.source !== "feedback"
          ? { 0: c.sla_first_response_s }
          : {};
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const after = thresholds[c.escalation_level];
      if (after == null || now < start + after * 1000) break;
      const next = c.escalation_level + 1;
      const from = personByLevel(c.escalation_level);
      const at = start + after * 1000;
      await addCaseEvent(c.id, {
        id: detId(c.id, `esc${next}`),
        event_type: "escalated",
        actor_id: undefined,
        description: next === 1 ? ESCALATION_TEXT[1](`Captain ${from.first}`) : ESCALATION_TEXT[2](),
        metadata: { script_key: `esc${next}`, simulated: true },
        created_at: iso(at),
      });
      await patch({ escalation_level: next, escalated_at: iso(at), owner_id: personByLevel(next).id });
    }
  }

  // 2. Scripted responder (skipped for manual cases: the Captain Console is the responder)
  if (c.sim_mode === "manual") return;

  if (!c.first_responded_at) {
    const level = responderLevel(c.sim_mode);
    if (level === null || c.escalation_level < level) return;
    const levelStart = c.escalation_level === 0 ? start : Date.parse(c.escalated_at ?? c.server_received_at ?? c.created_at);
    const ackAt = levelStart + ackDelayS(c) * 1000;
    if (now < ackAt) return;
    const who = personByLevel(c.escalation_level);
    const text =
      c.source === "feedback"
        ? `${who.first} has seen your feedback and is preparing your recovery call.`
        : c.severity === 1
          ? `${who.first} is on it and calling you now.`
          : c.severity === 2
            ? `${who.first} has seen your report and is checking with the supplier.`
            : `${who.first} has your message and will reply shortly.`;
    await addCaseEvent(c.id, {
      id: detId(c.id, "ack"),
      event_type: "acknowledged",
      actor_id: who.id,
      description: text,
      metadata: {
        script_key: "ack",
        simulated: true,
        eta: c.source === "feedback" ? "Recovery call within 2 hours" : c.severity === 1 ? "Call now" : "Update in a minute",
      },
      created_at: iso(ackAt),
    });
    await patch({ status: "acknowledged", owner_id: who.id, first_responded_at: iso(ackAt) });
  }

  // 3. Scripted progress after the acknowledgement
  if (c.first_responded_at) {
    const ackMs = Date.parse(c.first_responded_at);
    const who = personById(c.owner_id) ?? PEOPLE[0];
    for (const step of progressSteps(c)) {
      if (keys.has(step.key)) continue;
      const at = ackMs + step.afterAckS * 1000;
      if (now < at) break;
      await addCaseEvent(c.id, {
        id: detId(c.id, step.key),
        event_type: step.event_type,
        actor_id: who.id,
        description: step.description.replace("{name}", who.first),
        metadata: { script_key: step.key, simulated: true, eta: step.eta },
        created_at: iso(at),
      });
      if (step.chat) {
        await addMessage({
          id: detId(c.id, `chat-${step.key}`),
          trip_id: c.trip_id,
          case_id: c.id,
          sender_type: "captain",
          sender_id: who.id,
          content: step.chat,
          synced: true,
          created_at: iso(at),
          metadata: { simulated: true },
        });
      }
      if (step.resolve) {
        await patch({
          status: "resolved",
          resolved_at: iso(at),
          resolution_note: step.resolve.note,
          compensation_offered: step.resolve.compensation,
        });
      } else if (step.status) {
        await patch({ status: step.status });
      }
    }
  }
}

async function advanceEdits(now: number): Promise<void> {
  const db = getDb();
  const requests = await db.editRequests.where("status").anyOf("quoted", "accepted").toArray();
  for (const er of requests) {
    if (er.status === "quoted" && er.price_held_until && Date.parse(er.price_held_until) < now) {
      await db.editRequests.update(er.id, { status: "expired", updated_at: iso(now) });
    }
    if (er.status === "accepted" && !er.manual_review && er.accepted_at && now >= Date.parse(er.accepted_at) + EDIT_APPLY_DELAY_S * 1000) {
      try {
        await applyEdit(er, "Aastha Mehra");
      } catch (err) {
        console.error("Could not apply booking change", err);
        toast.error("A booking change could not be applied. Your Captain has been told.");
        await db.editRequests.update(er.id, { manual_review: true });
      }
    }
  }
}

/** Evening brief delivery (PRD E2): at 8 pm destination time, push now and SMS (mocked). */
let lastToastedBriefDay = 0;
async function deliverBriefs(trip: Trip): Promise<void> {
  const db = getDb();
  const now = tripNow(trip);
  const local = dateToZoned(now, trip.timezone);
  const dayCount = totalDays(trip);
  const n = daysBetween(trip.start_date, local.ymd) + 1; // today's trip day (<=0 before departure)

  let target = 0; // highest brief day already due
  if (n < 1) {
    if (local.ymd === addDays(trip.start_date, -1) && local.hour >= 20) target = 1;
  } else if (local.hour >= 20) target = Math.min(n + 1, dayCount);
  else target = Math.min(n, dayCount);

  const due = (await db.eveningBriefs.toArray()).filter((b) => b.day_number <= target && !b.delivered_push);
  for (const b of due) {
    await db.eveningBriefs.update(b.id, { delivered_push: true, delivered_sms: true, delivered_at: now.toISOString() });
  }
  const latest = due.find((b) => b.day_number === target);
  if (latest && latest.day_number !== lastToastedBriefDay && local.hour >= 20) {
    lastToastedBriefDay = latest.day_number;
    toast("Evening brief for tomorrow is ready", {
      description: `Day ${latest.day_number} plan, pickups and weather. (SMS copy would be sent.)`,
      action: { label: "Open", onClick: () => (window.location.href = "/brief") },
    });
  }
}

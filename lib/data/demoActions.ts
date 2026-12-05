import { getDb } from "@/lib/offline/db";
import { openCase } from "@/lib/data/actions";
import { useDemo } from "@/lib/state/stores";
import { dateToZoned } from "@/lib/time/dates";
import { tripNow, requireTrip } from "@/lib/data/context";
import type { Severity } from "@/lib/types";

/** Simulation Panel actions (the /demo page). Demo-only: none of this exists in production. */

export const INJECT_PRESETS: Record<Severity, { title: string; description: string }> = {
  1: {
    title: "Urgent: driver did not show at the airport, it is dark and we have two children",
    description: "Landed 40 minutes ago at DPS. Our driver has not shown up. We are waiting with two children and my mother.",
  },
  2: {
    title: "Not as booked: hotel gave a shared transfer instead of private",
    description: "We were put in a shared van with other guests. Our booking says private transfer.",
  },
  3: {
    title: "Question: can we move the dinner to 8 pm tomorrow?",
    description: "Can the Jimbaran dinner time be pushed half an hour later?",
  },
  4: {
    title: "Follow-up: where is my refund for the cancelled activity?",
    description: "Checking on the refund status for the activity I cancelled.",
  },
};

export async function injectCase(severity: Severity): Promise<{ caseId: string; queued: boolean }> {
  const preset = INJECT_PRESETS[severity];
  const out = await openCase({ severity, title: preset.title, description: preset.description, source: "chat" });
  return { caseId: out.caseId, queued: out.queued };
}

/** Shift open cases back in time so SLA clocks breach and auto-escalation fires. */
export async function warpCases(seconds: number): Promise<number> {
  const db = getDb();
  const open = await db.cases.where("status").anyOf("open", "acknowledged", "in_progress").toArray();
  const back = (iso?: string) => (iso ? new Date(Date.parse(iso) - seconds * 1000).toISOString() : undefined);
  for (const c of open) {
    if (!c.server_received_at) continue;
    await db.cases.update(c.id, {
      server_received_at: back(c.server_received_at),
      first_responded_at: back(c.first_responded_at),
      escalated_at: back(c.escalated_at),
    });
  }
  const quotes = await db.editRequests.where("status").equals("quoted").toArray();
  for (const q of quotes) await db.editRequests.update(q.id, { price_held_until: back(q.price_held_until) });
  const accepted = await db.editRequests.where("status").equals("accepted").toArray();
  for (const a of accepted) await db.editRequests.update(a.id, { accepted_at: back(a.accepted_at) });
  return open.length;
}

/** Skip ahead past the 15-minute price hold so a quote expires. */
export async function expirePriceHolds(): Promise<number> {
  const db = getDb();
  const quotes = await db.editRequests.where("status").equals("quoted").toArray();
  for (const q of quotes) {
    await db.editRequests.update(q.id, { price_held_until: new Date(Date.now() - 1000).toISOString() });
  }
  return quotes.length;
}

/** Make the Captain unresponsive on one open case so it escalates (switches the case to scripted mode). */
export async function makeCaptainUnresponsive(caseId: string, mode: "captain_unreachable" | "nobody_answers"): Promise<void> {
  const db = getDb();
  const c = await db.cases.get(caseId);
  if (!c) throw new Error("Case not found");
  if (c.first_responded_at) throw new Error("This case was already acknowledged. Inject a new Sev-1 first.");
  await db.cases.update(caseId, { sim_mode: mode });
  // 61 seconds ahead triggers the first escalation immediately
  await warpCases(61);
}

/** Time-warp the demo clock by a number of minutes. */
export function warpClockMinutes(minutes: number): void {
  useDemo.getState().warpClock(minutes * 60_000);
}

/** Jump the demo clock to a destination wall-clock time today (or tomorrow if already past). */
export async function jumpClockTo(hour: number, minute = 0): Promise<void> {
  const trip = await requireTrip();
  const now = tripNow(trip);
  const local = dateToZoned(now, trip.timezone);
  let delta = (hour * 60 + minute - (local.hour * 60 + local.minute)) * 60_000;
  if (delta <= 0) delta += 24 * 60 * 60_000;
  useDemo.getState().warpClock(delta);
}

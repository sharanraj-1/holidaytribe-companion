import { getDb } from "@/lib/offline/db";
import { addCaseEvent, addMessage } from "@/lib/data/caseStore";
import { applyEdit, denyEdit } from "@/lib/data/editApply";
import type { Person } from "@/lib/sim/caseScript";
import { PEOPLE, personByLevel } from "@/lib/sim/caseScript";
import type { Case, CaseEventType, EditRequest } from "@/lib/types";
import { nowIso } from "@/lib/utils";

/**
 * Captain Console actions: the human side of the support flows. Each action writes a visible
 * case event (so the traveller's tracker updates) and switches the case to manual mode so the
 * scripted ops simulator stops driving it.
 */
async function loadCase(id: string): Promise<Case> {
  const c = await getDb().cases.get(id);
  if (!c) throw new Error("Case not found");
  if (!c.synced) throw new Error("This case has not reached the ops team yet (the traveller is offline).");
  return c;
}

async function record(c: Case, op: Person, type: CaseEventType, description: string, extra: Partial<Case> = {}, eta?: string) {
  const at = nowIso();
  await addCaseEvent(c.id, {
    event_type: type,
    actor_id: op.id,
    description,
    metadata: { by_console: true, operator: op.name, eta },
    created_at: at,
  });
  await getDb().cases.update(c.id, { sim_mode: "manual", updated_at: at, ...extra });
}

export async function consoleAcknowledge(caseId: string, op: Person): Promise<void> {
  const c = await loadCase(caseId);
  if (c.first_responded_at) throw new Error("Already acknowledged");
  const at = nowIso();
  const text =
    c.severity === 1
      ? `${op.first} is on it and calling you now.`
      : `${op.first} has seen your ${c.source === "feedback" ? "feedback" : "report"} and is on it.`;
  await record(c, op, "acknowledged", text, { status: "acknowledged", owner_id: op.id, first_responded_at: at }, c.severity === 1 ? "Call now" : "Update soon");
}

export async function consoleAssign(caseId: string, op: Person): Promise<void> {
  const c = await loadCase(caseId);
  if (c.owner_id === op.id) throw new Error(`Already assigned to ${op.first}`);
  await record(c, op, "assigned", `${op.name} (${op.role}) took over this case.`, { owner_id: op.id });
}

export async function consoleSupplierContacted(caseId: string, op: Person, note?: string): Promise<void> {
  const c = await loadCase(caseId);
  const patch: Partial<Case> = { status: "in_progress" };
  if (!c.first_responded_at) Object.assign(patch, { first_responded_at: nowIso(), owner_id: op.id });
  await record(c, op, "supplier_contacted", note?.trim() || "We have contacted the supplier and are arranging a fix.", patch, "Update soon");
}

export async function consolePostUpdate(caseId: string, op: Person, text: string, eta: string | undefined, alsoChat: boolean): Promise<void> {
  const c = await loadCase(caseId);
  const msg = text.trim();
  if (!msg) throw new Error("Write an update first");
  await record(c, op, "update", msg, {}, eta?.trim() || undefined);
  if (alsoChat) {
    await addMessage({
      trip_id: c.trip_id,
      case_id: c.id,
      sender_type: "captain",
      sender_id: op.id,
      content: msg,
      synced: true,
    });
  }
}

export async function consoleEscalate(caseId: string, op: Person): Promise<void> {
  const c = await loadCase(caseId);
  if (c.escalation_level >= 2) throw new Error("Already at the top of the escalation chain");
  const next = c.escalation_level + 1;
  const to = personByLevel(next);
  await record(c, op, "escalated", `${op.first} escalated this case to ${to.role.toLowerCase()} ${to.name}.`, {
    escalation_level: next,
    escalated_at: nowIso(),
    owner_id: to.id,
    first_responded_at: undefined,
    status: "open",
  });
}

export async function consoleResolve(caseId: string, op: Person, note: string, compensation?: string): Promise<void> {
  const c = await loadCase(caseId);
  const text = note.trim();
  if (!text) throw new Error("Write a resolution note first. The traveller sees it.");
  const at = nowIso();
  await record(
    c,
    op,
    "resolved",
    `Resolved. ${text}${compensation?.trim() ? ` Compensation: ${compensation.trim()}.` : ""}`,
    {
      status: "resolved",
      resolved_at: at,
      resolution_note: text,
      compensation_offered: compensation?.trim() || undefined,
      first_responded_at: c.first_responded_at ?? at,
      owner_id: c.owner_id ?? op.id,
    },
  );
}

export async function consoleApproveEdit(er: EditRequest, op: Person): Promise<void> {
  if (er.status !== "accepted") throw new Error("Only a confirmed request can be approved");
  await applyEdit(er, op.name);
}

export async function consoleDenyEdit(er: EditRequest, op: Person, reason: string): Promise<void> {
  if (er.status !== "accepted") throw new Error("Only a confirmed request can be denied");
  const text = reason.trim();
  if (!text) throw new Error("Give the traveller a reason");
  await denyEdit(er, text, op.name);
}

export { PEOPLE };

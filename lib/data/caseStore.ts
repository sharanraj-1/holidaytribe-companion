import { getDb } from "@/lib/offline/db";
import type { Case, CaseEvent, Message, SimMode } from "@/lib/types";
import type { CaseCreateResult } from "@/lib/api/contracts";
import { uuid } from "@/lib/utils";

/**
 * Local persistence helpers for cases. A case exists locally from the moment it is created
 * (synced = false when queued offline) and is upgraded in place when the server acknowledges it.
 */
export interface NewCaseInput {
  id: string;
  trip_id: string;
  reporter_id: string;
  severity: Case["severity"];
  title: string;
  description?: string;
  source: Case["source"];
  channel?: Case["channel"];
  location?: { lat: number; lng: number };
  sim_mode: SimMode;
  created_at?: string;
}

export async function insertLocalCase(input: NewCaseInput, sla: { first: number; resolution: number }): Promise<Case> {
  const now = input.created_at ?? new Date().toISOString();
  const c: Case = {
    id: input.id,
    trip_id: input.trip_id,
    reporter_id: input.reporter_id,
    severity: input.severity,
    title: input.title,
    description: input.description,
    status: "open",
    sla_first_response_s: sla.first,
    sla_resolution_s: sla.resolution,
    escalation_level: 0,
    location_lat: input.location?.lat,
    location_lng: input.location?.lng,
    channel: input.channel ?? "app",
    created_at: now,
    updated_at: now,
    source: input.source,
    synced: false,
    sim_mode: input.sim_mode,
  };
  await getDb().cases.put(c);
  return c;
}

/** Apply the server's acknowledgement to the local case (creates it if only the queue knew about it). */
export async function applyCaseResult(
  result: CaseCreateResult,
  fallback: Omit<NewCaseInput, "id"> & { id?: string },
): Promise<void> {
  const db = getDb();
  await db.transaction("rw", [db.cases, db.caseEvents], async () => {
    const existing = await db.cases.get(result.case_id);
    const base: Case =
      existing ??
      ({
        id: result.case_id,
        trip_id: fallback.trip_id,
        reporter_id: fallback.reporter_id,
        severity: result.severity,
        title: fallback.title,
        description: fallback.description,
        status: "open",
        sla_first_response_s: result.sla_first_response_s,
        sla_resolution_s: result.sla_resolution_s,
        escalation_level: 0,
        location_lat: fallback.location?.lat,
        location_lng: fallback.location?.lng,
        channel: fallback.channel ?? "app",
        created_at: fallback.created_at ?? result.server_received_at,
        updated_at: result.server_received_at,
        source: fallback.source,
        synced: false,
        sim_mode: fallback.sim_mode,
      } satisfies Case);

    await db.cases.put({
      ...base,
      severity: result.severity,
      owner_id: result.owner.id,
      sla_first_response_s: result.sla_first_response_s,
      sla_resolution_s: result.sla_resolution_s,
      server_received_at: result.server_received_at,
      synced: true,
      updated_at: result.server_received_at,
    });

    const queuedLate = existing && Date.parse(result.server_received_at) - Date.parse(existing.created_at) > 30_000;
    const events: CaseEvent[] = result.events.map((e) => ({
      id: e.id,
      case_id: result.case_id,
      event_type: e.event_type,
      actor_id: e.actor_id,
      description: queuedLate ? `${e.description} (You reported this while offline; it reached us when you reconnected.)` : e.description,
      metadata: {},
      created_at: e.created_at,
    }));
    await db.caseEvents.bulkPut(events);
  });
}

export async function addCaseEvent(
  caseId: string,
  event: Omit<CaseEvent, "id" | "case_id" | "metadata"> & { metadata?: CaseEvent["metadata"]; id?: string },
): Promise<void> {
  await getDb().caseEvents.put({
    id: event.id ?? uuid(),
    case_id: caseId,
    event_type: event.event_type,
    actor_id: event.actor_id,
    description: event.description,
    metadata: event.metadata ?? {},
    created_at: event.created_at,
  });
}

export async function addMessage(m: Omit<Message, "id" | "created_at" | "metadata" | "synced"> & Partial<Pick<Message, "id" | "created_at" | "metadata" | "synced">>): Promise<Message> {
  const full: Message = {
    id: m.id ?? uuid(),
    created_at: m.created_at ?? new Date().toISOString(),
    metadata: m.metadata ?? {},
    synced: m.synced ?? true,
    trip_id: m.trip_id,
    case_id: m.case_id,
    sender_type: m.sender_type,
    sender_id: m.sender_id,
    content: m.content,
    read_at: m.read_at,
  };
  await getDb().messages.put(full);
  return full;
}

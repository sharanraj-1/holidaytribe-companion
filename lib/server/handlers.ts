import type { AvniContext } from "@/lib/avni/respond";
import { avniRespond } from "@/lib/avni/respond";
import type { CaseCreateRequest, CaseCreateResult, SyncItemRequest, SyncItemResult } from "@/lib/api/contracts";
import { IDS } from "@/lib/mock/tripData";
import { FEEDBACK_RECOVERY_SLA, SEVERITY } from "@/lib/logic/severity";
import { SUPPORT } from "@/lib/config";

/**
 * Server-side business logic (stand-in for the Supabase Edge Functions `sos`, `sync`).
 * Stateless: every function takes the request and returns the records the client should store.
 * Case IDs are client-generated, which makes retries idempotent.
 */

const CAPTAIN = { id: IDS.captain, name: "Aastha Mehra", phone: "+91 90000 11001" };

function eventId(caseId: string, key: string): string {
  // Deterministic so a replayed sync item cannot duplicate timeline events
  const hex = Array.from(`${caseId}:${key}`).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(16).padStart(8, "0");
  return `${caseId.slice(0, 8)}-${hex.slice(0, 4)}-4${hex.slice(4, 7)}-8000-${hex.padEnd(12, "0").slice(0, 12)}`;
}

export function createCase(req: CaseCreateRequest, now = new Date()): CaseCreateResult {
  const sev = SEVERITY[req.severity];
  const sla_first = req.sla_override?.first_response_s ?? sev.firstResponseS;
  const sla_res = req.sla_override?.resolution_s ?? sev.resolutionS;
  const receivedAt = now.toISOString();

  let message: string;
  let description: string;
  if (req.source === "feedback") {
    message = `Your thumbs-down reached Captain ${CAPTAIN.name}. She will call you within 2 hours.`;
    description = `Your thumbs-down opened a Severity 2 case. Captain ${CAPTAIN.name} will call you within 2 hours.`;
  } else if (req.severity === 1) {
    message = `We're on it. Captain ${CAPTAIN.name} has been paged and will call within 60 seconds.`;
    description = `Case received${req.channel === "sms" ? " by SMS" : ""}. Captain ${CAPTAIN.name} has been paged${req.location ? " with your location" : ""}.`;
  } else if (req.severity === 2) {
    message = `We're on it. Captain ${CAPTAIN.name} will respond within 15 minutes.`;
    description = `Case received. Captain ${CAPTAIN.name} has been notified and will respond within 15 minutes.`;
  } else {
    message = `Captain ${CAPTAIN.name} has your message and will reply within 4 hours.`;
    description = `Case received. Captain ${CAPTAIN.name} will reply within 4 hours.`;
  }

  return {
    case_id: req.client_id,
    severity: req.severity,
    owner: CAPTAIN,
    sla_first_response_s: sla_first,
    sla_resolution_s: sla_res,
    server_received_at: receivedAt,
    events: [
      {
        id: eventId(req.client_id, "created"),
        event_type: "created",
        description,
        created_at: receivedAt,
      },
    ],
    message,
  };
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

export function processSyncItem(item: SyncItemRequest, now = new Date()): SyncItemResult {
  const base = { client_id: item.client_id, server_id: item.entity_id };
  const p = item.payload;

  try {
    switch (item.entity_type) {
      case "case": {
        const result = createCase(
          {
            client_id: item.entity_id,
            trip_id: item.trip_id,
            reporter_id: item.user_id,
            severity: (p.severity as 1 | 2 | 3 | 4) ?? 3,
            title: str(p.title, "Support request"),
            description: str(p.description) || undefined,
            channel: (p.channel as CaseCreateRequest["channel"]) ?? "app",
            source: (p.source as CaseCreateRequest["source"]) ?? "chat",
            location: p.location as CaseCreateRequest["location"],
            created_at: item.created_at,
          },
          now,
        );
        return { ...base, status: "synced", case: result };
      }

      case "message": {
        const ctx = p.context as AvniContext | undefined;
        const text = str(p.content);
        if (!ctx || !text) return { ...base, status: "failed", error: "Message payload is incomplete" };
        const avni = avniRespond(text, ctx, { localHour: typeof p.local_hour === "number" ? p.local_hour : undefined });
        let caseResult: CaseCreateResult | undefined;
        if (avni.case_required && avni.suggested_case) {
          caseResult = createCase(
            {
              client_id: str(p.case_id) || item.entity_id,
              trip_id: item.trip_id,
              reporter_id: item.user_id,
              severity: avni.suggested_case.severity,
              title: avni.suggested_case.title,
              description: text,
              channel: "app",
              source: "chat",
              location: p.location as CaseCreateRequest["location"],
              created_at: item.created_at,
            },
            now,
          );
        }
        return { ...base, status: "synced", avni, case: caseResult };
      }

      case "feedback": {
        if (p.rating === "down") {
          const title = str(p.item_title, "a service");
          const caseResult = createCase(
            {
              client_id: str(p.triggered_case_id) || `${item.entity_id}`,
              trip_id: item.trip_id,
              reporter_id: item.user_id,
              severity: 2,
              title: `Thumbs-down: ${title}`,
              description: [str(p.comment), Array.isArray(p.tags) ? `Tags: ${(p.tags as string[]).join(", ")}` : ""].filter(Boolean).join(" | ") || undefined,
              channel: "app",
              source: "feedback",
              created_at: item.created_at,
              sla_override: { first_response_s: FEEDBACK_RECOVERY_SLA.firstResponseS, resolution_s: FEEDBACK_RECOVERY_SLA.resolutionS },
            },
            now,
          );
          return { ...base, status: "synced", case: caseResult };
        }
        return { ...base, status: "synced" };
      }

      case "promise_confirm": {
        if (p.status === "missing") {
          const caseResult = createCase(
            {
              client_id: str(p.case_id) || item.entity_id,
              trip_id: item.trip_id,
              reporter_id: item.user_id,
              severity: 3,
              title: "Promise Lock: something is missing",
              description: str(p.note, "Traveller says an inclusion does not match what they were sold."),
              channel: "app",
              source: "promise",
              created_at: item.created_at,
            },
            now,
          );
          return { ...base, status: "synced", case: caseResult };
        }
        return { ...base, status: "synced" };
      }

      case "review":
        return { ...base, status: "synced" };

      default:
        return { ...base, status: "failed", error: `Unknown entity type` };
    }
  } catch (err) {
    return { ...base, status: "failed", error: err instanceof Error ? err.message : "Unknown server error" };
  }
}

export const SOS_SMS = {
  number: SUPPORT.sosSmsNumber,
  keyword: SUPPORT.sosKeyword,
};

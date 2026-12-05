/**
 * API contracts shared by the Next.js route handlers (the stand-in for Supabase Edge Functions)
 * and the browser client. One zod schema is the single source of truth for both sides.
 */
import { z } from "zod";

export const severitySchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

// ---------------------------------------------------------------- Avni chat
export const avniContextSchema = z.object({
  traveller_first_name: z.string(),
  captain: z.object({ name: z.string(), phone: z.string() }),
  duty_captain: z.object({ name: z.string() }),
  support_phone: z.string(),
  sos_sms_number: z.string(),
  hotel_address_local: z.string(),
  current_day: z.number().int().nullable(),
  day_count: z.number().int(),
  days: z.array(
    z.object({
      day_number: z.number().int(),
      date: z.string(),
      title: z.string(),
      weather_summary: z.string(),
      items: z.array(
        z.object({
          time: z.string(),
          title: z.string(),
          type: z.string(),
          included: z.boolean(),
          driver_name: z.string().optional(),
          driver_phone: z.string().optional(),
          meal: z.object({ plan: z.string(), veg: z.boolean() }).optional(),
          address_local: z.string().optional(),
        }),
      ),
    }),
  ),
  inclusions: z.array(
    z.object({ day_number: z.number().int().nullable(), category: z.string(), description: z.string() }),
  ),
});

export const avniChatRequestSchema = z.object({
  trip_id: z.string().min(1),
  message: z.string().trim().min(1).max(2000),
  local_hour: z.number().int().min(0).max(23).optional(),
  location: z.object({ lat: z.number(), lng: z.number() }).optional(),
  context: avniContextSchema,
});
export type AvniChatRequest = z.infer<typeof avniChatRequestSchema>;

export const avniChatResponseSchema = z.object({
  reply: z.string(),
  severity: severitySchema,
  category: z.string(),
  triage_reasons: z.array(z.string()),
  escalated_to_human: z.boolean(),
  case_required: z.boolean(),
  suggested_case: z
    .object({
      title: z.string(),
      severity: severitySchema,
      sla_first_response_s: z.number(),
      sla_resolution_s: z.number(),
    })
    .optional(),
  tools_used: z.array(z.string()),
  quick_replies: z.array(z.string()),
  source: z.literal("avni-mock"),
});
export type AvniChatResponse = z.infer<typeof avniChatResponseSchema>;

// ---------------------------------------------------------------- cases
export const caseCreateRequestSchema = z.object({
  client_id: z.string().min(1),
  trip_id: z.string().min(1),
  reporter_id: z.string().min(1),
  severity: severitySchema,
  title: z.string().trim().min(1).max(200),
  description: z.string().max(4000).optional(),
  channel: z.enum(["app", "sms", "whatsapp", "call"]).default("app"),
  source: z.enum(["sos", "chat", "feedback", "handoff", "voucher", "promise"]),
  location: z.object({ lat: z.number(), lng: z.number() }).optional(),
  created_at: z.string(),
  sla_override: z.object({ first_response_s: z.number(), resolution_s: z.number() }).optional(),
});
export type CaseCreateRequest = z.infer<typeof caseCreateRequestSchema>;

export interface CaseCreateResult {
  case_id: string;
  severity: 1 | 2 | 3 | 4;
  owner: { id: string; name: string; phone: string };
  sla_first_response_s: number;
  sla_resolution_s: number;
  server_received_at: string;
  events: { id: string; event_type: "created" | "assigned" | "sms_sent"; actor_id?: string; description: string; created_at: string }[];
  message: string;
}

// ---------------------------------------------------------------- sync
export const syncItemSchema = z.object({
  client_id: z.string().min(1),
  entity_type: z.enum(["feedback", "message", "case", "review", "promise_confirm"]),
  entity_id: z.string().min(1),
  trip_id: z.string().min(1),
  user_id: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  created_at: z.string(),
});
export type SyncItemRequest = z.infer<typeof syncItemSchema>;

export const syncRequestSchema = z.object({ items: z.array(syncItemSchema).min(1).max(50) });

export interface SyncItemResult {
  client_id: string;
  server_id: string;
  status: "synced" | "failed";
  error?: string;
  /** Present for entity types that spawn a case (SOS, thumbs-down, Promise Lock gap, escalated message) */
  case?: CaseCreateResult;
  /** Present for messages: Avni's reply generated server-side */
  avni?: AvniChatResponse;
}

export interface SyncResponse {
  processed: number;
  failed: number;
  results: SyncItemResult[];
}

// ---------------------------------------------------------------- booking edits
export const editQuoteRequestSchema = z.object({
  client_id: z.string().min(1),
  trip_id: z.string().min(1),
  category: z.enum(["room_upgrade", "date_shift", "activity_swap", "meal_change", "cancellation"]),
  option_id: z.string().min(1),
  notes: z.string().max(1000).optional(),
  target: z
    .object({
      inclusion_id: z.string(),
      description: z.string(),
      day_number: z.number().int().nullable(),
      category: z.string(),
      price_inr: z.number().nullable(),
      room_type: z.string().optional(),
    })
    .optional(),
  days_to_departure: z.number().int(),
  days_to_service: z.number().int().optional(),
});
export type EditQuoteRequest = z.infer<typeof editQuoteRequestSchema>;

export const editConfirmRequestSchema = z.object({
  trip_id: z.string().min(1),
  edit_request_id: z.string().min(1),
  token: z.string().min(1),
  action: z.enum(["confirm", "decline"]),
});
export type EditConfirmRequest = z.infer<typeof editConfirmRequestSchema>;

// ---------------------------------------------------------------- family share
export const shareCreateRequestSchema = z.object({
  trip_id: z.string().min(1),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

import { getDb } from "@/lib/offline/db";
import { api, ApiError, OfflineError } from "@/lib/api/client";
import {
  avniChatResponseSchema,
  type AvniChatResponse,
  type CaseCreateResult,
} from "@/lib/api/contracts";
import { answerFromTrip } from "@/lib/avni/respond";
import { triage } from "@/lib/avni/triage";
import { FEEDBACK_RECOVERY_SLA, SEVERITY } from "@/lib/logic/severity";
import { isOnlineNow } from "@/lib/state/stores";
import { addMessage, applyCaseResult, insertLocalCase } from "@/lib/data/caseStore";
import {
  currentSimMode,
  currentUserId,
  getAvniContext,
  getLocation,
  requireTrip,
  tripCurrentDay,
  tripLocalHour,
  tripNow,
} from "@/lib/data/context";
import { dateToZoned, daysBetween } from "@/lib/time/dates";
import { enqueue, processSyncQueue } from "@/lib/offline/sync";
import type { Case, EditCategory, EditQuote, EditRequest, Feedback, Review, Severity } from "@/lib/types";
import { errorMessage, nowIso, uuid } from "@/lib/utils";

/**
 * Traveller-side mutations. Pattern for every write (architecture 6.1):
 * write to IndexedDB first, then send if online or leave in the sync queue if not.
 * Functions return what actually happened (`synced` / `queued`) so the UI never claims success
 * for something that has not reached the server.
 */

// ---------------------------------------------------------------- cases
export interface OpenCaseInput {
  severity: Severity;
  title: string;
  description?: string;
  source: Case["source"];
  channel?: Case["channel"];
  location?: { lat: number; lng: number };
  id?: string;
  sla?: { first: number; resolution: number };
}

export interface OpenCaseOutcome {
  caseId: string;
  /** true = saved on this phone only; the team has NOT received it yet */
  queued: boolean;
  message: string;
  result?: CaseCreateResult;
}

export async function openCase(input: OpenCaseInput): Promise<OpenCaseOutcome> {
  const trip = await requireTrip();
  const userId = currentUserId();
  const id = input.id ?? uuid();
  const sev = SEVERITY[input.severity];
  const sla = input.sla ?? { first: sev.firstResponseS, resolution: sev.resolutionS };
  const simMode = currentSimMode();
  const base = {
    id,
    trip_id: trip.id,
    reporter_id: userId,
    severity: input.severity,
    title: input.title,
    description: input.description,
    source: input.source,
    channel: input.channel,
    location: input.location,
    sim_mode: simMode,
  };

  const existing = await getDb().cases.get(id);
  if (!existing) await insertLocalCase(base, sla);

  if (isOnlineNow()) {
    try {
      const result = await api.post<CaseCreateResult>("/api/cases", {
        client_id: id,
        trip_id: trip.id,
        reporter_id: userId,
        severity: input.severity,
        title: input.title,
        description: input.description,
        channel: input.channel ?? "app",
        source: input.source,
        location: input.location,
        created_at: nowIso(),
        sla_override: input.sla ? { first_response_s: input.sla.first, resolution_s: input.sla.resolution } : undefined,
      });
      await applyCaseResult(result, base);
      return { caseId: id, queued: false, message: result.message, result };
    } catch (err) {
      if (!(err instanceof OfflineError) && !(err instanceof ApiError && err.status >= 500)) throw err;
      // fall through to the queue
    }
  }

  await enqueue({
    entity_type: "case",
    entity_id: id,
    trip_id: trip.id,
    user_id: userId,
    payload: {
      severity: input.severity,
      title: input.title,
      description: input.description,
      source: input.source,
      channel: input.channel ?? "app",
      location: input.location,
      sim_mode: simMode,
    },
  });
  return {
    caseId: id,
    queued: true,
    message: "Saved on your phone. It has NOT reached our team yet. Call or send the SOS SMS now.",
  };
}

/** Sev-1 SOS tap: open the case immediately, attaching location when available (US-C1). */
export async function triggerSos(severity: Severity, text?: string): Promise<OpenCaseOutcome & { hasLocation: boolean }> {
  const location = isOnlineNow() || severity === 1 ? await getLocation() : undefined;
  const label = SEVERITY[severity].picker;
  const outcome = await openCase({
    severity,
    title: text?.trim() ? text.trim().slice(0, 120) : label,
    description: text?.trim() || label,
    source: "sos",
    location,
  });
  return { ...outcome, hasLocation: Boolean(location) };
}

// ---------------------------------------------------------------- chat with Avni
export type ChatOutcome =
  | { status: "answered"; severity: Severity; caseId?: string; casePending?: boolean }
  | { status: "offline_local"; severity: Severity; caseId?: string; escalate: boolean }
  | { status: "queued"; severity: Severity; error: string };

export async function sendChatMessage(text: string): Promise<ChatOutcome> {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Type a message first");
  const db = getDb();
  const trip = await requireTrip();
  const userId = currentUserId();
  const ctx = await getAvniContext();
  const localHour = tripLocalHour(trip);
  const local = triage(trimmed, { localHour });

  const msg = await addMessage({
    trip_id: trip.id,
    sender_type: "traveller",
    sender_id: userId,
    content: trimmed,
    synced: false,
    metadata: { severity: local.severity },
  });

  if (isOnlineNow()) {
    try {
      const location = local.severity <= 2 ? await getLocation() : undefined;
      const reply = await api.post<AvniChatResponse>(
        "/api/avni/chat",
        { trip_id: trip.id, message: trimmed, local_hour: localHour, location, context: ctx },
        avniChatResponseSchema,
      );
      await db.messages.update(msg.id, { synced: true, metadata: { ...msg.metadata, severity: reply.severity } });

      let caseId: string | undefined;
      let casePending = false;
      if (reply.case_required && reply.suggested_case) {
        const out = await openCase({
          severity: reply.suggested_case.severity,
          title: reply.suggested_case.title,
          description: trimmed,
          source: "chat",
          location,
        });
        caseId = out.caseId;
        casePending = out.queued;
        await db.messages.update(msg.id, { case_id: caseId });
      }
      await addMessage({
        trip_id: trip.id,
        case_id: caseId,
        sender_type: "avni",
        content: casePending
          ? `${reply.reply}\n\nHeads up: the connection dropped while opening your case. It is saved on your phone but has NOT reached the team yet. Please call or send the SOS SMS.`
          : reply.reply,
        synced: true,
        metadata: {
          severity: reply.severity,
          tools_used: reply.tools_used,
          source: reply.source,
          quick_replies: reply.quick_replies,
          escalation: reply.case_required ? { severity: reply.severity, case_id: caseId, offline: casePending } : undefined,
        },
      });
      return { status: "answered", severity: reply.severity, caseId, casePending };
    } catch (err) {
      // fall through to the offline path; the UI is told why (not silent)
      const reason = err instanceof Error ? err.message : "Avni could not be reached";
      return await queueMessage(msg.id, trimmed, local.severity, ctx, localHour, userId, trip.id, reason);
    }
  }

  return await queueMessage(msg.id, trimmed, local.severity, ctx, localHour, userId, trip.id, "You are offline");
}

async function queueMessage(
  messageId: string,
  text: string,
  severity: Severity,
  ctx: Awaited<ReturnType<typeof getAvniContext>>,
  localHour: number,
  userId: string,
  tripId: string,
  reason: string,
): Promise<ChatOutcome> {
  const db = getDb();
  const urgent = severity <= 2;
  const answer = severity === 3 ? answerFromTrip(text, ctx) : null;
  const caseId = urgent ? uuid() : undefined;

  if (caseId) {
    await insertLocalCase(
      {
        id: caseId,
        trip_id: tripId,
        reporter_id: userId,
        severity,
        title: `${severity === 1 ? "Urgent" : "Not as booked"}: ${text.slice(0, 70)}`,
        description: text,
        source: "chat",
        sim_mode: currentSimMode(),
      },
      { first: SEVERITY[severity].firstResponseS, resolution: SEVERITY[severity].resolutionS },
    );
    await db.messages.update(messageId, { case_id: caseId });
  }

  await enqueue({
    entity_type: "message",
    entity_id: messageId,
    trip_id: tripId,
    user_id: userId,
    payload: {
      content: text,
      context: ctx,
      local_hour: localHour,
      case_id: caseId,
      sim_mode: currentSimMode(),
      answered_locally: Boolean(answer),
    },
  });

  const phone = ctx.support_phone;
  let content: string;
  if (urgent) {
    content = `${reason}, and this sounds urgent (Severity ${severity}). Your message is saved and will reach Captain ${ctx.captain.name} the moment you reconnect, but do not wait for that. Call ${phone} now, or send the SOS SMS from the buttons below.`;
  } else if (answer) {
    content = `${answer.text}\n\n(Answered from your offline trip pack. ${reason}, so your message will also go to Avni when you reconnect.)`;
  } else {
    content = `${reason}. Your message is saved on your phone and will be sent to Avni and Captain ${ctx.captain.name} when you reconnect. For anything urgent, call ${phone}.`;
  }
  await addMessage({
    trip_id: tripId,
    case_id: caseId,
    sender_type: "avni",
    content,
    synced: true,
    metadata: {
      severity,
      local_only: true,
      tools_used: answer?.tools,
      source: "offline-trip-pack",
      escalation: urgent ? { severity, case_id: caseId, offline: true } : undefined,
    },
  });

  if (urgent) return { status: "offline_local", severity, caseId, escalate: true };
  if (answer) return { status: "offline_local", severity, escalate: false };
  return { status: "queued", severity, error: reason };
}

/** Human handoff: hands the conversation to the Captain as a Sev-3 case (PRD: Captain within 4 hours). */
export async function handoverToCaptain(context?: string): Promise<OpenCaseOutcome> {
  const trip = await requireTrip();
  const db = getDb();
  const recent = (await db.messages.orderBy("created_at").reverse().limit(12).toArray())
    .filter((m) => m.sender_type === "traveller")
    .map((m) => m.content);
  const summary = context ?? recent[0] ?? "Traveller asked to speak to their Captain";
  const outcome = await openCase({
    severity: 3,
    title: `Chat handover: ${summary.slice(0, 80)}`,
    description: [`Handed over from Avni chat.`, ...recent.slice(0, 3).reverse().map((t) => `Traveller: ${t}`)].join("\n"),
    source: "handoff",
  });
  await addMessage({
    trip_id: trip.id,
    case_id: outcome.caseId,
    sender_type: "system",
    content: outcome.queued
      ? "You asked for your Captain. It is saved on your phone and will be sent when you reconnect."
      : "Handed over to Captain Aastha with the conversation so far. She replies within 4 hours (sooner in working hours).",
    synced: true,
    metadata: { escalation: { severity: 3, case_id: outcome.caseId, offline: outcome.queued } },
  });
  return outcome;
}

// ---------------------------------------------------------------- feedback
export interface FeedbackInput {
  itemId: string;
  itemTitle: string;
  dayNumber: number;
  serviceType: string;
  inclusionId?: string;
  rating: Feedback["rating"];
  tags: string[];
  comment?: string;
}

export interface FeedbackOutcome {
  feedbackId: string;
  synced: boolean;
  caseId?: string;
  error?: string;
}

export async function submitFeedback(input: FeedbackInput): Promise<FeedbackOutcome> {
  const db = getDb();
  const trip = await requireTrip();
  const userId = currentUserId();

  const already = await db.feedback.where("item_id").equals(input.itemId).first();
  if (already) throw new Error("You have already rated this service.");

  const id = uuid();
  const caseId = input.rating === "down" ? uuid() : undefined;
  const fb: Feedback = {
    id,
    trip_id: trip.id,
    user_id: userId,
    inclusion_id: input.inclusionId,
    day_number: input.dayNumber,
    service_type: input.serviceType,
    rating: input.rating,
    tags: input.tags,
    comment: input.comment?.trim() || undefined,
    triggered_case_id: caseId,
    synced: false,
    created_at: nowIso(),
    item_id: input.itemId,
    item_title: input.itemTitle,
  };
  await db.feedback.put(fb);

  if (caseId) {
    await insertLocalCase(
      {
        id: caseId,
        trip_id: trip.id,
        reporter_id: userId,
        severity: 2,
        title: `Thumbs-down: ${input.itemTitle}`,
        description: [fb.comment, input.tags.length ? `Tags: ${input.tags.join(", ")}` : ""].filter(Boolean).join(" | ") || undefined,
        source: "feedback",
        sim_mode: currentSimMode(),
      },
      { first: FEEDBACK_RECOVERY_SLA.firstResponseS, resolution: FEEDBACK_RECOVERY_SLA.resolutionS },
    );
  }

  await enqueue({
    entity_type: "feedback",
    entity_id: id,
    trip_id: trip.id,
    user_id: userId,
    payload: {
      rating: input.rating,
      tags: input.tags,
      comment: fb.comment,
      item_title: input.itemTitle,
      day_number: input.dayNumber,
      service_type: input.serviceType,
      triggered_case_id: caseId,
      sim_mode: currentSimMode(),
    },
  });

  if (!isOnlineNow()) return { feedbackId: id, synced: false, caseId };
  const sync = await processSyncQueue();
  const after = await db.feedback.get(id);
  return { feedbackId: id, synced: Boolean(after?.synced), caseId, error: after?.synced ? undefined : sync.error ?? "Will retry automatically" };
}

// ---------------------------------------------------------------- promise lock
export async function confirmPromiseLock(
  status: "matches" | "missing",
  note?: string,
): Promise<{ synced: boolean; caseId?: string }> {
  const db = getDb();
  const trip = await requireTrip();
  const userId = currentUserId();
  const at = nowIso();
  const caseId = status === "missing" ? uuid() : undefined;

  if (status === "matches") {
    const all = await db.inclusions.toArray();
    await Promise.all(
      all.filter((i) => !i.details.cancelled).map((i) => db.inclusions.update(i.id, { traveller_confirmed: true, confirmed_at: at })),
    );
  } else if (caseId) {
    await insertLocalCase(
      {
        id: caseId,
        trip_id: trip.id,
        reporter_id: userId,
        severity: 3,
        title: "Promise Lock: something is missing",
        description: note,
        source: "promise",
        sim_mode: currentSimMode(),
      },
      { first: SEVERITY[3].firstResponseS, resolution: SEVERITY[3].resolutionS },
    );
  }

  const item = await enqueue({
    entity_type: "promise_confirm",
    entity_id: caseId ?? uuid(),
    trip_id: trip.id,
    user_id: userId,
    payload: { status, note, case_id: caseId, sim_mode: currentSimMode() },
  });

  if (!isOnlineNow()) return { synced: false, caseId };
  await processSyncQueue();
  const after = await db.syncQueue.get(item.id);
  return { synced: after?.status === "synced", caseId };
}

// ---------------------------------------------------------------- reviews and sharing
export async function submitReview(rating: number, body: string): Promise<{ synced: boolean }> {
  const db = getDb();
  const trip = await requireTrip();
  const userId = currentUserId();
  const id = uuid();
  const review: Review = {
    id,
    trip_id: trip.id,
    user_id: userId,
    rating,
    body: body.trim() || undefined,
    captain_thanked: true,
    verified: true,
    published: false,
    synced: false,
    created_at: nowIso(),
  };
  await db.reviews.put(review);
  await enqueue({ entity_type: "review", entity_id: id, trip_id: trip.id, user_id: userId, payload: { rating, body } });
  if (!isOnlineNow()) return { synced: false };
  await processSyncQueue();
  return { synced: Boolean((await db.reviews.get(id))?.synced) };
}

export async function createFamilyLink(): Promise<{ url: string; expiresAt: string }> {
  const trip = await requireTrip();
  const res = await api.post<{ token: string; expires_at: string }>("/api/share", { trip_id: trip.id, start_date: trip.start_date });
  const url = `${window.location.origin}/f/${encodeURIComponent(res.token)}`;
  await getDb().kv.put({ key: "family_link", value: { url, expiresAt: res.expires_at } });
  return { url, expiresAt: res.expires_at };
}

export async function ensureReferral(): Promise<{ code: string; url: string }> {
  const db = getDb();
  const trip = await requireTrip();
  const existing = await db.referrals.where("trip_id").equals(trip.id).first();
  const code = existing?.referral_code ?? `RIYA-AASTHA-${trip.booking_id.slice(-4)}`;
  if (!existing) {
    await db.referrals.put({
      id: uuid(),
      referrer_id: currentUserId(),
      trip_id: trip.id,
      captain_id: trip.captain_id,
      referral_code: code,
      channel: "share_link",
      clicked_count: 0,
      converted: false,
      created_at: nowIso(),
    });
  }
  return { code, url: `${window.location.origin}/r/${code}` };
}

// ---------------------------------------------------------------- booking edits
export interface QuoteInput {
  category: EditCategory;
  optionId: string;
  targetInclusionId?: string;
  notes?: string;
}

interface QuoteResponse {
  id: string;
  status: "quoted" | "unavailable";
  reason?: string;
  quote?: EditQuote;
  quote_token?: string;
  price_difference_cents?: number;
  price_held_until?: string;
}

/** Steps 1-2: request, availability check, quote. Needs a connection (real-time pricing). */
export async function requestEditQuote(input: QuoteInput): Promise<EditRequest> {
  if (!isOnlineNow()) throw new OfflineError("Booking changes need a connection because prices and availability are checked live.");
  const db = getDb();
  const trip = await requireTrip();
  const id = uuid();
  const now = tripNow(trip);
  const localYmd = dateToZoned(now, trip.timezone).ymd;
  const inc = input.targetInclusionId ? await db.inclusions.get(input.targetInclusionId) : undefined;
  const card = inc?.day_number ? await db.dayCards.where("day_number").equals(inc.day_number).first() : undefined;

  const pending: EditRequest = {
    id,
    trip_id: trip.id,
    user_id: currentUserId(),
    edit_type: "agent_led",
    description: inc ? `${input.optionId.replace(/_/g, " ")} for: ${inc.description}` : input.optionId.replace(/_/g, " "),
    old_value: inc ? { description: inc.description } : undefined,
    currency: "INR",
    status: "pending",
    created_at: nowIso(),
    updated_at: nowIso(),
    category: input.category,
    option_id: input.optionId,
    target_inclusion_id: input.targetInclusionId,
    target_day_number: inc?.day_number ?? null,
    manual_review: currentSimMode() === "manual",
  };
  await db.editRequests.put(pending);

  try {
    const res = await api.post<QuoteResponse>("/api/edit-request", {
      client_id: id,
      trip_id: trip.id,
      category: input.category,
      option_id: input.optionId,
      notes: input.notes,
      target: inc
        ? {
            inclusion_id: inc.id,
            description: inc.description,
            day_number: inc.day_number,
            category: inc.category,
            price_inr: typeof inc.details.price_inr === "number" ? inc.details.price_inr : null,
          }
        : undefined,
      days_to_departure: daysBetween(localYmd, trip.start_date),
      days_to_service: card ? daysBetween(localYmd, card.date) : undefined,
    });

    const updated: Partial<EditRequest> =
      res.status === "quoted"
        ? {
            status: "quoted",
            quote: res.quote,
            quote_token: res.quote_token,
            price_difference_cents: res.price_difference_cents,
            price_held_until: res.price_held_until,
            new_value: res.quote ? { description: res.quote.title } : undefined,
            description: res.quote?.title ?? pending.description,
            updated_at: nowIso(),
          }
        : { status: "unavailable", unavailable_reason: res.reason, updated_at: nowIso() };
    await db.editRequests.update(id, updated);
    return (await db.editRequests.get(id))!;
  } catch (err) {
    await db.editRequests.delete(id); // never leave a phantom request behind
    throw err;
  }
}

interface ConfirmResponse {
  id: string;
  status: "accepted" | "rejected" | "expired";
  message: string;
  payment_ref?: string;
  amount_inr?: number;
}

/** Step 3: explicit confirmation. Never called automatically. */
export async function confirmEdit(id: string): Promise<{ status: ConfirmResponse["status"]; message: string }> {
  const db = getDb();
  const er = await db.editRequests.get(id);
  if (!er || er.status !== "quoted" || !er.quote_token) throw new Error("This quote is no longer available. Please request a new quote.");
  if (er.price_held_until && Date.parse(er.price_held_until) < Date.now()) {
    await db.editRequests.update(id, { status: "expired", updated_at: nowIso() });
    return { status: "expired", message: "The 15-minute price hold has ended. Please request a new quote." };
  }
  const res = await api.put<ConfirmResponse>("/api/edit-request", {
    trip_id: er.trip_id,
    edit_request_id: id,
    token: er.quote_token,
    action: "confirm",
  });
  if (res.status === "accepted") {
    await db.editRequests.update(id, {
      status: "accepted",
      accepted_at: nowIso(),
      payment_ref: res.payment_ref,
      manual_review: currentSimMode() === "manual" || Boolean(er.manual_review),
      updated_at: nowIso(),
    });
  } else if (res.status === "expired") {
    await db.editRequests.update(id, { status: "expired", updated_at: nowIso() });
  }
  return { status: res.status, message: res.message };
}

export async function declineEdit(id: string): Promise<void> {
  const db = getDb();
  const er = await db.editRequests.get(id);
  if (!er || (er.status !== "quoted" && er.status !== "unavailable")) return;
  await db.editRequests.update(id, { status: "rejected", decline_reason: "Declined by you. No charge.", updated_at: nowIso() });
  if (er.quote_token && isOnlineNow()) {
    // Best effort: the server is stateless, so this only mirrors the decision
    try {
      await api.put("/api/edit-request", { trip_id: er.trip_id, edit_request_id: id, token: er.quote_token, action: "decline" });
    } catch (err) {
      console.warn("Decline mirror failed (local decision stands):", errorMessage(err));
    }
  }
}

// ---------------------------------------------------------------- misc
export function currentDayFor(trip: Awaited<ReturnType<typeof requireTrip>>): number | null {
  return tripCurrentDay(trip);
}

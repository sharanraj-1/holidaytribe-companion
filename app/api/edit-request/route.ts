import { editConfirmRequestSchema, editQuoteRequestSchema } from "@/lib/api/contracts";
import { buildQuote } from "@/lib/server/editEngine";
import { jsonError, jsonOk, parseBody, simulateLatency } from "@/lib/server/http";
import { signToken, verifyToken } from "@/lib/server/sign";
import { EDIT_APPLY_DELAY_S } from "@/lib/config";

export const dynamic = "force-dynamic";

interface QuoteTokenPayload extends Record<string, unknown> {
  rid: string;
  tid: string;
  diff: number;
  opt: string;
  until: number; // epoch ms
}

/**
 * POST /api/edit-request
 * Step 1 and 2 of a booking edit: check availability and return a price quote with a signed,
 * 15-minute price hold. Nothing is charged here.
 */
export async function POST(req: Request) {
  const parsed = await parseBody(req, editQuoteRequestSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  await simulateLatency(1600); // supplier availability check
  const now = new Date();
  const outcome = buildQuote(data, now);

  if (outcome.status === "unavailable") {
    return jsonOk({
      id: data.client_id,
      status: "unavailable" as const,
      reason: outcome.reason,
      requires_confirmation: false,
      checked_at: now.toISOString(),
    });
  }

  const heldUntil = new Date(now.getTime() + outcome.quote.hold_minutes * 60_000);
  const token = signToken({
    rid: data.client_id,
    tid: data.trip_id,
    diff: outcome.quote.difference_inr,
    opt: outcome.quote.option_id,
    until: heldUntil.getTime(),
  } satisfies QuoteTokenPayload);

  return jsonOk({
    id: data.client_id,
    status: "quoted" as const,
    quote: outcome.quote,
    quote_token: token,
    price_difference_cents: outcome.quote.difference_inr * 100,
    price_held_until: heldUntil.toISOString(),
    requires_confirmation: true,
    checked_at: now.toISOString(),
  });
}

/**
 * PUT /api/edit-request
 * Step 3: the traveller's explicit decision. The token proves the price and hold window; an
 * expired or tampered token is rejected, so the app can never charge an unconfirmed price.
 */
export async function PUT(req: Request) {
  const parsed = await parseBody(req, editConfirmRequestSchema);
  if (!parsed.ok) return parsed.response;
  const { token, edit_request_id, trip_id, action } = parsed.data;

  const payload = verifyToken<QuoteTokenPayload>(token);
  if (!payload || payload.rid !== edit_request_id || payload.tid !== trip_id) {
    return jsonError(400, "invalid_quote", "This quote could not be verified. Please request a new quote.");
  }

  await simulateLatency(500);

  if (action === "decline") {
    return jsonOk({ id: edit_request_id, status: "rejected" as const, message: "Change declined. You have not been charged." });
  }

  if (Date.now() > payload.until) {
    return jsonOk({
      id: edit_request_id,
      status: "expired" as const,
      message: "The 15-minute price hold has ended, so this price is no longer guaranteed. Please request a new quote.",
    });
  }

  return jsonOk({
    id: edit_request_id,
    status: "accepted" as const,
    amount_inr: payload.diff,
    payment_ref: `DEMO-${edit_request_id.slice(0, 8).toUpperCase()}`,
    apply_eta_s: EDIT_APPLY_DELAY_S,
    message:
      payload.diff > 0
        ? "Confirmed. (Prototype: no real payment was taken.) Captain Aastha is applying your change."
        : payload.diff < 0
          ? "Confirmed. (Prototype: no real refund is issued.) Captain Aastha is applying your change."
          : "Confirmed. Captain Aastha is applying your change.",
  });
}

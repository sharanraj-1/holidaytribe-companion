import type { EditQuote } from "@/lib/types";
import type { EditQuoteRequest } from "@/lib/api/contracts";
import { EDIT_OPTIONS } from "@/lib/edit/catalog";
import { PRICE_HOLD_MINUTES } from "@/lib/config";

/**
 * Mock availability and pricing engine. There are no supplier APIs in the prototype, so the
 * rules below stand in for them. Each rule returns either a quote or a reason it is unavailable.
 */
export type QuoteOutcome =
  | { status: "quoted"; quote: EditQuote }
  | { status: "unavailable"; reason: string };

function roundTo100(n: number): number {
  return Math.round(n / 100) * 100;
}

function restAfterComma(desc: string): string {
  const i = desc.indexOf(",");
  return i === -1 ? desc : desc.slice(i + 1).trim();
}

export function buildQuote(req: EditQuoteRequest, now: Date): QuoteOutcome {
  const option = EDIT_OPTIONS.find((o) => o.id === req.option_id && o.category === req.category);
  if (!option) return { status: "unavailable", reason: "That change option does not exist." };

  const checkedAt = now.toISOString();
  const target = req.target;
  const base = {
    option_id: option.id,
    title: option.label,
    hold_minutes: PRICE_HOLD_MINUTES,
    availability_checked_at: checkedAt,
  };

  switch (option.id) {
    case "pool_villa": {
      if (!target || target.category !== "accommodation" || !target.price_inr) {
        return { status: "unavailable", reason: "Pick the stay you want to upgrade." };
      }
      const diff = roundTo100(target.price_inr * 0.34);
      return {
        status: "quoted",
        quote: {
          ...base,
          old_price_inr: target.price_inr,
          new_price_inr: target.price_inr + diff,
          difference_inr: diff,
          refundability: "partly",
          refundability_note: "50% of the upgrade amount is non-refundable once the hotel confirms.",
          promise_changes: [
            { label: "Room type", from: target.description, to: `Pool Villa with private plunge pool, ${restAfterComma(target.description)}` },
          ],
          supplier_note: "The hotel confirmed one Pool Villa is free for your dates.",
        },
      };
    }

    case "family_suite":
      return {
        status: "unavailable",
        reason: "The hotel's Family Suites are sold out for your dates. Your Captain can ask for a waitlist or suggest a nearby property.",
      };

    case "swing_waterfall":
    case "rafting": {
      if (!target || target.category !== "activity" || !target.price_inr) {
        return { status: "unavailable", reason: "Pick the activity you want to swap." };
      }
      const newPrice = option.id === "swing_waterfall" ? 6000 : 11000;
      const diff = newPrice - target.price_inr;
      const refundOk = diff < 0;
      return {
        status: "quoted",
        quote: {
          ...base,
          old_price_inr: target.price_inr,
          new_price_inr: newPrice,
          difference_inr: diff,
          refundability: refundOk ? "refundable" : "partly",
          refundability_note: refundOk
            ? "The difference is refunded to your original payment method in 5 to 7 working days."
            : "The new activity is non-refundable within 72 hours of the start time.",
          promise_changes: [{ label: "Activity", from: target.description, to: option.label }],
          supplier_note: "The supplier has slots on your day.",
        },
      };
    }

    case "jain_veg": {
      if (!target || target.category !== "meal") return { status: "unavailable", reason: "Pick the meal to change." };
      return {
        status: "quoted",
        quote: {
          ...base,
          old_price_inr: 0,
          new_price_inr: 0,
          difference_inr: 0,
          refundability: "refundable",
          refundability_note: "No charge, no payment needed.",
          promise_changes: [{ label: "Meal plan", from: target.description, to: `${target.description} (strict Jain: no onion, garlic or root vegetables)` }],
          supplier_note: "The kitchen has confirmed Jain preparation.",
        },
      };
    }

    case "candlelight_dinner": {
      if (!target || target.category !== "meal") return { status: "unavailable", reason: "Pick the meal to change." };
      if (!/dinner/i.test(target.description)) {
        return { status: "unavailable", reason: "A candlelight dinner can only replace a dinner. Pick a dinner." };
      }
      return {
        status: "quoted",
        quote: {
          ...base,
          old_price_inr: 0,
          new_price_inr: 6500,
          difference_inr: 6500,
          refundability: "non_refundable",
          refundability_note: "Non-refundable once the venue sets up your table.",
          promise_changes: [{ label: "Dinner", from: target.description, to: "Private candlelight dinner, set vegetarian menu for 4" }],
          supplier_note: "Table held for your family.",
        },
      };
    }

    case "plus_one_day": {
      if (req.days_to_departure <= 5) {
        return {
          status: "unavailable",
          reason: `The airline and hotel cut-off for date changes is 5 days before departure. Your trip leaves in ${Math.max(req.days_to_departure, 0)} day${req.days_to_departure === 1 ? "" : "s"}, so this change can no longer be made in the app. Your Captain can try a manual request.`,
        };
      }
      return {
        status: "quoted",
        quote: {
          ...base,
          old_price_inr: 285000,
          new_price_inr: 294800,
          difference_inr: 9800,
          refundability: "non_refundable",
          refundability_note: "Airline fare difference is non-refundable.",
          promise_changes: [{ label: "Trip dates", from: "As booked", to: "All services move +1 day" }],
          supplier_note: "Airline and hotels confirmed availability for the shifted dates.",
        },
      };
    }

    case "cancel_service": {
      if (!target || !target.price_inr) {
        return {
          status: "unavailable",
          reason: "This item is part of the bundled package price, so there is no separately refundable amount. Your Captain can cancel it manually and tell you what you would get back.",
        };
      }
      const days = req.days_to_service ?? req.days_to_departure;
      const pct = days >= 7 ? 10 : days >= 3 ? 30 : days >= 1 ? 60 : 100;
      const penalty = roundTo100((target.price_inr * pct) / 100);
      const refund = target.price_inr - penalty;
      const policy =
        pct === 100
          ? "Cancellation less than 24 hours before the service: 100% charge."
          : `Cancellation ${days >= 7 ? "7 or more days" : days >= 3 ? "3 to 6 days" : "1 to 2 days"} before the service: ${pct}% charge.`;
      return {
        status: "quoted",
        quote: {
          ...base,
          old_price_inr: target.price_inr,
          new_price_inr: 0,
          difference_inr: -refund,
          refundability: pct === 100 ? "non_refundable" : "partly",
          refundability_note:
            refund > 0
              ? `You get back INR ${refund.toLocaleString("en-IN")} after a INR ${penalty.toLocaleString("en-IN")} penalty.`
              : "No refund is due at this point.",
          promise_changes: [{ label: "Removed from Promise Lock", from: target.description, to: "Cancelled" }],
          cancellation: {
            policy,
            penalty_inr: penalty,
            refund_inr: refund,
            refund_timeline: "5 to 7 working days to your original payment method",
            visa_protect: "Not applicable. Visa Protect covers visa rejection on a whole trip, not single services.",
          },
          supplier_note: "Supplier cancellation terms applied.",
        },
      };
    }

    default:
      return { status: "unavailable", reason: "That change is not available in the app. Your Captain can help." };
  }
}

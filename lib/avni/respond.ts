import type { Severity } from "@/lib/types";
import { SEVERITY } from "@/lib/logic/severity";
import { formatHm } from "@/lib/time/dates";
import { triage, type TriageResult } from "./triage";

/**
 * Avni mock AI service. No external model or API key: replies are pre-written templates
 * filled from the trip context, chosen by keyword matching. The same function runs on the
 * server (/api/avni/chat) and in the browser (offline answers from the cached trip pack).
 */

export interface AvniDay {
  day_number: number;
  date: string;
  title: string;
  weather_summary: string;
  items: {
    time: string;
    title: string;
    type: string;
    included: boolean;
    driver_name?: string;
    driver_phone?: string;
    meal?: { plan: string; veg: boolean };
    address_local?: string;
  }[];
}

export interface AvniContext {
  traveller_first_name: string;
  captain: { name: string; phone: string };
  duty_captain: { name: string };
  support_phone: string;
  sos_sms_number: string;
  hotel_address_local: string;
  current_day: number | null; // null before departure
  day_count: number;
  days: AvniDay[];
  inclusions: { day_number: number | null; category: string; description: string }[];
}

export interface AvniReply {
  reply: string;
  severity: Severity;
  category: string;
  triage_reasons: string[];
  escalated_to_human: boolean;
  case_required: boolean;
  suggested_case?: { title: string; severity: Severity; sla_first_response_s: number; sla_resolution_s: number };
  tools_used: string[];
  quick_replies: string[];
  source: "avni-mock";
}

const STOPWORDS = new Set([
  "is", "are", "the", "a", "an", "my", "our", "we", "i", "do", "does", "did", "in", "on", "at", "for", "to", "of", "and",
  "included", "include", "includes", "inclusion", "inclusions", "covered", "paid", "what", "whats", "which", "it", "this",
  "that", "with", "have", "has", "there", "any", "can", "me", "us", "you", "please", "tell", "about", "if", "or", "be",
  "trip", "package", "booking", "tomorrow", "today",
]);

function resolveDay(msg: string, ctx: AvniContext): { day: AvniDay | undefined; label: string } {
  const lower = msg.toLowerCase();
  const explicit = lower.match(/day\s*(\d)/);
  let n: number;
  let label: string;
  if (explicit) {
    n = Number(explicit[1]);
    label = `Day ${n}`;
  } else if (/\btomorrow\b/.test(lower)) {
    n = (ctx.current_day ?? 0) + 1;
    label = "tomorrow";
  } else if (/\btoday\b|\btonight\b/.test(lower)) {
    n = ctx.current_day ?? 1;
    label = "today";
  } else {
    // Default: the next day that still has something to do
    n = ctx.current_day ?? 1;
    label = ctx.current_day === null ? "Day 1" : "today";
  }
  const day = ctx.days.find((d) => d.day_number === Math.min(Math.max(n, 1), ctx.day_count));
  return { day, label: day && label !== "today" && label !== "tomorrow" ? `Day ${day.day_number}` : label };
}

interface Answer {
  text: string;
  tools: string[];
}

export function answerFromTrip(msg: string, ctx: AvniContext): Answer | null {
  const lower = msg.toLowerCase();
  const { day, label } = resolveDay(msg, ctx);

  // Captain / contact
  if (/\b(captain|aastha|who (do|can) i (call|contact)|contact (number|details)|human|speak to (a )?(person|someone))\b/.test(lower)) {
    return {
      text: `Your Trip Captain is ${ctx.captain.name} (${ctx.captain.phone}). She is available 8 am to 9 pm IST and ${ctx.duty_captain.name} covers nights. The 24x7 line is ${ctx.support_phone}.`,
      tools: ["get_captain_info"],
    };
  }

  // Hotel address
  if (/\b(hotel|villa|resort|stay)\b.*\b(address|where|location|map)\b|\baddress\b/.test(lower)) {
    return {
      text: `Your Ubud villa address, to show a driver: ${ctx.hotel_address_local}. All addresses are also on your day cards and in Vouchers, offline.`,
      tools: ["lookup_day_card"],
    };
  }

  // Weather
  if (/\b(weather|rain|umbrella|hot|forecast|temperature)\b/.test(lower) && day) {
    return {
      text: `Weather for ${label} (Day ${day.day_number}): ${day.weather_summary}. This is a static forecast in the prototype.`,
      tools: ["lookup_day_card"],
    };
  }

  // Pickup / timings / driver
  if (/\b(pick-?up|pick me|what time|when (do|does|is|are|will)|timing|leave|start|depart|driver|guide|number|phone)\b/.test(lower) && day) {
    const moves = day.items.filter((i) => i.driver_name || i.type === "transfer" || i.type === "activity");
    if (moves.length) {
      const lines = moves.slice(0, 3).map(
        (i) => `${formatHm(i.time)}: ${i.title}${i.driver_name ? ` with ${i.driver_name}${i.driver_phone ? ` (${i.driver_phone})` : ""}` : ""}`,
      );
      return {
        text: `Pickups and timings for ${label} (Day ${day.day_number}, ${day.title}):\n${lines.join("\n")}`,
        tools: ["lookup_day_card"],
      };
    }
    return { text: `Day ${day.day_number} has no fixed pickups. Your day is free. Ask your Captain if you want a plan.`, tools: ["lookup_day_card"] };
  }

  // Meals
  if (/\b(meal|meals|breakfast|lunch|dinner|food|veg|vegetarian|eat)\b/.test(lower) && day) {
    const meals = day.items.filter((i) => i.type === "meal");
    if (meals.length) {
      const lines = meals.map(
        (m) => `${formatHm(m.time)} ${m.title}: ${m.included ? "included" : "NOT included"}${m.meal ? (m.meal.veg ? ", vegetarian" : ", non-vegetarian") : ""}`,
      );
      return { text: `Meals for ${label} (Day ${day.day_number}):\n${lines.join("\n")}`, tools: ["lookup_day_card", "check_inclusion"] };
    }
    return { text: `No meals are scheduled on Day ${day.day_number}.`, tools: ["lookup_day_card"] };
  }

  // Inclusion lookup (ilike over inclusions)
  if (/\b(included|include|includes|covered|paid|inclusion|inclusions|come with|does (it|the .*) have)\b/.test(lower)) {
    const words = lower
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w));
    if (words.length) {
      const hits = ctx.inclusions.filter((inc) => words.some((w) => inc.description.toLowerCase().includes(w)));
      if (hits.length) {
        const lines = hits.slice(0, 4).map((h) => `- ${h.day_number ? `Day ${h.day_number}: ` : ""}${h.description}`);
        return { text: `Yes, I found this in your booking:\n${lines.join("\n")}\nSee Promise Lock for the full list.`, tools: ["check_inclusion"] };
      }
      return {
        text: `I could not find that in your Promise Lock, so I will not guess. It may not be included. I can ask ${ctx.captain.name} to confirm.`,
        tools: ["check_inclusion"],
      };
    }
  }

  return null;
}

function sev1Reply(ctx: AvniContext, why: string[]): string {
  const first = ctx.traveller_first_name;
  const reason = why.length ? ` (${why.slice(0, 2).join(", ")})` : "";
  return [
    `${first}, I am treating this as urgent${reason}. I have opened a Severity 1 case and paged Captain ${ctx.captain.name}. A human will call you within 60 seconds.`,
    `If anyone is in immediate danger, call 112 first. Otherwise stay where you are if it is safe and keep your phone on.`,
    `You can also call now: ${ctx.captain.phone} (Captain) or ${ctx.support_phone} (24x7).`,
  ].join("\n\n");
}

function sev2Reply(ctx: AvniContext, category: string): string {
  const base = `I am sorry, that is not what you were promised. I have opened a Severity 2 case: Captain ${ctx.captain.name} will respond within 15 minutes and the aim is a fix within 2 hours, with any compensation shown in the tracker.`;
  if (/extra charge|charge/.test(category)) {
    return `${base}\n\nPlease do not pay anything extra on the spot. Show the "Already paid" card on your day card and call us if they insist.`;
  }
  return `${base}\n\nIf you can, send me a photo or a line about what you were told versus what you got. Your Promise Lock is attached to the case.`;
}

export function avniRespond(message: string, ctx: AvniContext, opts: { localHour?: number } = {}): AvniReply {
  const t: TriageResult = triage(message, opts);
  const base = {
    severity: t.severity,
    category: t.category,
    triage_reasons: t.reasons,
    source: "avni-mock" as const,
  };

  if (t.severity === 1) {
    return {
      ...base,
      reply: sev1Reply(ctx, t.reasons),
      escalated_to_human: true,
      case_required: true,
      suggested_case: {
        title: `Urgent: ${truncate(message, 70)}`,
        severity: 1,
        sla_first_response_s: SEVERITY[1].firstResponseS,
        sla_resolution_s: SEVERITY[1].resolutionS,
      },
      tools_used: ["create_case", "get_captain_info"],
      quick_replies: [],
    };
  }

  if (t.severity === 2) {
    return {
      ...base,
      reply: sev2Reply(ctx, t.category),
      escalated_to_human: true,
      case_required: true,
      suggested_case: {
        title: `Not as booked: ${truncate(message, 70)}`,
        severity: 2,
        sla_first_response_s: SEVERITY[2].firstResponseS,
        sla_resolution_s: SEVERITY[2].resolutionS,
      },
      tools_used: ["create_case", "check_inclusion"],
      quick_replies: [],
    };
  }

  if (t.severity === 4) {
    return {
      ...base,
      reply: `Noted as a follow-up (Severity 4). You will see updates in the tracker within 48 hours. Refund and cancellation status is under Booking changes. If it is urgent, tell me and I will upgrade it.`,
      escalated_to_human: false,
      case_required: false,
      tools_used: [],
      quick_replies: ["Hand over to my Captain"],
    };
  }

  // Severity 3: try to answer from the trip data, never invent
  const answer = answerFromTrip(message, ctx);
  if (answer) {
    return {
      ...base,
      reply: answer.text,
      escalated_to_human: false,
      case_required: false,
      tools_used: answer.tools,
      quick_replies: ["What is included tomorrow?", "Hand over to my Captain"],
    };
  }
  return {
    ...base,
    reply: `I do not have that in your trip pack, and I will not guess. I can hand this to Captain ${ctx.captain.name}; she replies within 4 hours (sooner in working hours).`,
    escalated_to_human: false,
    case_required: false,
    tools_used: [],
    quick_replies: ["Hand over to my Captain"],
  };
}

function truncate(s: string, n: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}...` : t;
}

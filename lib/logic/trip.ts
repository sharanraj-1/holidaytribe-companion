import type { DayCard, DayItem, Feedback, ReadinessCategory, ReadinessItem, Trip } from "@/lib/types";
import { zonedToDate } from "@/lib/time/dates";

// ---------------------------------------------------------------- readiness
export const READINESS_CATEGORIES: { id: ReadinessCategory; label: string }[] = [
  { id: "visa", label: "Visa" },
  { id: "flights", label: "Flights" },
  { id: "hotels", label: "Hotels" },
  { id: "transfers", label: "Transfers" },
  { id: "activities", label: "Activities" },
  { id: "insurance_forex", label: "Insurance and forex" },
];

export type Tone = "green" | "amber" | "red";

export interface CategoryReadiness {
  id: ReadinessCategory;
  label: string;
  tone: Tone;
  ready: number;
  total: number;
  items: ReadinessItem[];
}

export function computeReadiness(items: ReadinessItem[]): { percent: number; categories: CategoryReadiness[]; ready: number; total: number } {
  const categories = READINESS_CATEGORIES.map((c) => {
    const rows = items.filter((i) => i.category === c.id);
    const ready = rows.filter((r) => r.status === "ready").length;
    const tone: Tone = rows.some((r) => r.status === "issue")
      ? "red"
      : rows.some((r) => r.status === "pending" || r.status === "in_progress")
        ? "amber"
        : "green";
    return { ...c, tone, ready, total: rows.length, items: rows };
  });
  const ready = items.filter((i) => i.status === "ready").length;
  return { percent: items.length ? Math.round((ready / items.length) * 100) : 0, categories, ready, total: items.length };
}

// ---------------------------------------------------------------- services that can be rated
export interface RateableService {
  item: DayItem;
  day: DayCard;
  endAt: Date;
  serviceType: "activity" | "transfer" | "hotel_night" | "meal";
}

function plusMinutes(hm: string, minutes: number): string {
  const [h, m] = hm.split(":").map(Number);
  const t = h * 60 + m + minutes;
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** Services whose end time has passed at the destination (PRD F1: prompt after each service ends). */
export function completedServices(cards: DayCard[], trip: Pick<Trip, "timezone">, now: Date): RateableService[] {
  const out: RateableService[] = [];
  for (const day of cards) {
    for (const item of day.items) {
      if (!item.included || item.title.startsWith("Cancelled")) continue;
      let serviceType: RateableService["serviceType"] | null = null;
      if (item.type === "activity") serviceType = "activity";
      else if (item.type === "transfer") serviceType = "transfer";
      else if (item.type === "hotel" && item.title.startsWith("Check out")) serviceType = "hotel_night";
      else if (item.type === "meal") serviceType = "meal";
      if (!serviceType) continue;
      const end = item.end_time ?? plusMinutes(item.time, item.type === "hotel" ? 30 : 60);
      const endAt = zonedToDate(day.date, end, trip.timezone);
      if (endAt.getTime() <= now.getTime()) out.push({ item, day, endAt, serviceType });
    }
  }
  return out.sort((a, b) => b.endAt.getTime() - a.endAt.getTime());
}

const PRIORITY: Record<RateableService["serviceType"], number> = { hotel_night: 0, activity: 1, transfer: 2, meal: 3 };

/** Un-rated, recently ended services, most important first. */
export function pendingFeedback(services: RateableService[], feedback: Feedback[], limit = 6): RateableService[] {
  const rated = new Set(feedback.map((f) => f.item_id));
  const todo = services.filter((s) => !rated.has(s.item.id));
  return todo
    .sort((a, b) => b.endAt.getTime() - a.endAt.getTime() || PRIORITY[a.serviceType] - PRIORITY[b.serviceType])
    .slice(0, limit);
}

export const SERVICE_TAGS: Record<"up" | "down", string[]> = {
  up: ["On time", "Great guide", "As promised", "Food", "Clean and comfortable"],
  down: ["Late", "Not as promised", "Food issue", "Crowded", "Rude or unhelpful", "Other"],
};

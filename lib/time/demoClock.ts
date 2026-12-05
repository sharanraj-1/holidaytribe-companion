import type { Trip } from "@/lib/types";
import { addDays, todayYmd, zonedToDate } from "./dates";

/**
 * Demo clock. A real trip is only "on trip" once, so evaluators can jump between
 * trip phases. The clock then ticks forward in real time from the chosen moment.
 */
export type DemoPhase = "pre" | "during" | "last";

export const PHASE_INFO: Record<DemoPhase, { label: string; short: string; description: string }> = {
  pre: {
    label: "3 days before departure",
    short: "T-3 days",
    description: "Readiness, offline trip pack, Promise Lock, booking edits.",
  },
  during: {
    label: "On trip - Day 4, 3:30 pm (Bali)",
    short: "On trip",
    description: "Hotel checkout and activities just ended: rate services, SOS, evening brief.",
  },
  last: {
    label: "Last evening - Day 7, 8:00 pm (Bali)",
    short: "Last evening",
    description: "Thank your Captain review and referral prompt.",
  },
};

/** Trip start date for a phase, anchored on today's real date. */
export function phaseStartDate(phase: DemoPhase): string {
  const today = todayYmd();
  switch (phase) {
    case "pre":
      return addDays(today, 3);
    case "during":
      return addDays(today, -3); // today in Bali == Day 4
    case "last":
      return addDays(today, -6); // Day 7
  }
}

/** Anchor instant of the phase (when the clock was set). */
function phaseAnchor(phase: DemoPhase, startYmd: string, tz: string): Date | null {
  switch (phase) {
    case "pre":
      return null; // uses real now
    case "during":
      return zonedToDate(addDays(startYmd, 3), "15:30", tz);
    case "last":
      return zonedToDate(addDays(startYmd, 6), "20:00", tz);
  }
}

/**
 * `offsetMs` is the cumulative time-warp from the Simulation Panel (skip ahead to the evening
 * brief, to when a service ends, and so on).
 */
export function demoNow(
  trip: Pick<Trip, "start_date" | "timezone"> | undefined,
  phase: DemoPhase,
  phaseSetAtMs: number,
  offsetMs = 0,
): Date {
  if (!trip || phase === "pre") return new Date(Date.now() + offsetMs);
  const anchor = phaseAnchor(phase, trip.start_date, trip.timezone);
  if (!anchor) return new Date(Date.now() + offsetMs);
  return new Date(anchor.getTime() + (Date.now() - phaseSetAtMs) + offsetMs);
}

/** Trip departure instant used for the countdown (06:30 IST on the start date). */
export function departureInstant(trip: Pick<Trip, "start_date">): Date {
  return zonedToDate(trip.start_date, "06:30", "Asia/Kolkata");
}

export function totalDays(trip: Pick<Trip, "start_date" | "end_date">): number {
  const a = new Date(trip.start_date + "T00:00:00Z").getTime();
  const b = new Date(trip.end_date + "T00:00:00Z").getTime();
  return Math.round((b - a) / 86_400_000) + 1;
}

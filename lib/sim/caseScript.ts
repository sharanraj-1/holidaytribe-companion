import type { Case, CaseEventType, SimMode } from "@/lib/types";
import { IDS } from "@/lib/mock/tripData";

/**
 * Simulated ops team (used when ops mode is not "manual"). In production, Captains and the
 * SLA-check Edge Function drive case events; the prototype scripts a responder per case and
 * lets a human take over from the Captain Console at any time (which switches the case to manual).
 *
 * Model:
 *  - Escalation is a SYSTEM behaviour (SLA breach), so it runs in every mode.
 *  - Responding and progressing the case is the ops team's behaviour: scripted here, or done
 *    by hand in the console.
 *  - Scripted events are marked metadata.simulated and labelled "Simulated" in the UI.
 */
export interface Person {
  id: string;
  name: string;
  first: string;
  role: string;
}

export const PEOPLE: Person[] = [
  { id: IDS.captain, name: "Aastha Mehra", first: "Aastha", role: "Trip Captain" },
  { id: IDS.dutyManager, name: "Rohan Kapoor", first: "Rohan", role: "Duty manager" },
  { id: IDS.seniorLead, name: "Meera Iyer", first: "Meera", role: "Senior lead" },
];

export function personByLevel(level: number): Person {
  return PEOPLE[Math.min(Math.max(level, 0), 2)];
}

export function personById(id?: string): Person | undefined {
  return PEOPLE.find((p) => p.id === id);
}

/** Which escalation level responds in each simulated mode; null = nobody (manual console). */
export function responderLevel(mode: SimMode): number | null {
  switch (mode) {
    case "normal":
      return 0;
    case "captain_unreachable":
      return 1;
    case "nobody_answers":
      return 2;
    case "manual":
      return null;
  }
}

/** Seconds after the responder's level was reached until they acknowledge. */
export function ackDelayS(c: Pick<Case, "severity" | "source">): number {
  if (c.source === "feedback") return 12;
  if (c.severity === 1) return 6;
  if (c.severity === 2) return 10;
  return 10;
}

export interface ProgressStep {
  key: string;
  afterAckS: number;
  event_type: CaseEventType;
  description: string; // "{name}" is replaced with the responder's first name
  eta?: string;
  status?: Case["status"];
  resolve?: { note: string; compensation?: string };
  chat?: string;
}

export function progressSteps(c: Pick<Case, "severity" | "source">): ProgressStep[] {
  if (c.source === "feedback") {
    return [
      { key: "call", afterAckS: 38, event_type: "call_made", description: "{name} called you to understand what went wrong and fix it.", eta: "Resolution note shortly", status: "in_progress" },
      {
        key: "resolved",
        afterAckS: 83,
        event_type: "resolved",
        description: "Resolved. {name} spoke to the supplier and credited INR 1,000 to your trip for the poor experience.",
        resolve: { note: "Recovery call completed. Supplier has been given feedback and the issue is logged against their score.", compensation: "INR 1,000 trip credit" },
      },
    ];
  }
  if (c.severity === 1) {
    return [
      { key: "supplier", afterAckS: 24, event_type: "supplier_contacted", description: "We have contacted your transfer supplier and are arranging a backup option.", eta: "Plan in about a minute", status: "in_progress" },
      { key: "plan", afterAckS: 70, event_type: "update", description: "Written plan: a backup car is dispatched, ETA 15 minutes. {name} stays on the line until you are picked up.", eta: "Pickup in 15 minutes" },
      {
        key: "resolved",
        afterAckS: 130,
        event_type: "resolved",
        description: "Resolved. You have been picked up and are on the way. A follow-up check-in is booked for tomorrow morning.",
        resolve: { note: "Backup car arrived. Original supplier flagged for the no-show.", compensation: "INR 1,500 ride credit" },
      },
    ];
  }
  if (c.severity === 2) {
    return [
      { key: "supplier", afterAckS: 30, event_type: "supplier_contacted", description: "Supplier contacted. They have confirmed the mistake and are correcting it.", eta: "Fix in about a minute", status: "in_progress" },
      {
        key: "resolved",
        afterAckS: 90,
        event_type: "resolved",
        description: "Fixed. What you were promised has been restored and {name} has updated your voucher.",
        resolve: { note: "Supplier corrected the booking to match your Promise Lock.", compensation: "INR 2,000 dining credit for the trouble" },
      },
    ];
  }
  return [
    {
      key: "reply",
      afterAckS: 20,
      event_type: "update",
      description: "{name} replied in chat and is confirming the details with the supplier.",
      chat: "I have your message and I am checking this with the supplier. I will update you here.",
    },
    {
      key: "resolved",
      afterAckS: 50,
      event_type: "resolved",
      description: "Answered in chat. {name} confirmed the details with the supplier.",
      resolve: { note: "Answered by your Captain in chat." },
      chat: "All sorted. I confirmed with the supplier and your plan stays as booked. Message me any time.",
    },
  ];
}

export const ESCALATION_TEXT = {
  1: (from: string) => `No response from ${from} within 60 seconds. Escalated to duty manager Rohan Kapoor.`,
  2: () => "No response within 5 minutes. Escalated to senior lead Meera Iyer.",
} as const;

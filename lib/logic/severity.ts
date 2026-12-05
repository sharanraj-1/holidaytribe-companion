import type { Severity } from "@/lib/types";

/** Severity model from PRD section 5c. */
export interface SeverityInfo {
  level: Severity;
  label: string;
  short: string;
  picker: string;
  firstResponse: string;
  resolutionTarget: string;
  firstResponseS: number;
  resolutionS: number;
  /** Tailwind classes: solid, soft background, text, border */
  solid: string;
  soft: string;
  text: string;
  border: string;
}

export const SEVERITY: Record<Severity, SeverityInfo> = {
  1: {
    level: 1,
    label: "Sev 1 - Safety or stranded",
    short: "Sev 1",
    picker: "I am stranded or unsafe",
    firstResponse: "A human within 60 seconds",
    resolutionTarget: "Written plan within 30 minutes",
    firstResponseS: 60,
    resolutionS: 30 * 60,
    solid: "bg-sev-1",
    soft: "bg-red-50 dark:bg-red-500/10",
    text: "text-red-700 dark:text-red-300",
    border: "border-sev-1",
  },
  2: {
    level: 2,
    label: "Sev 2 - Not as booked",
    short: "Sev 2",
    picker: "Something is not as booked",
    firstResponse: "A human within 15 minutes",
    resolutionTarget: "Resolution within 2 hours, with compensation shown",
    firstResponseS: 15 * 60,
    resolutionS: 2 * 3600,
    solid: "bg-sev-2",
    soft: "bg-orange-50 dark:bg-orange-500/10",
    text: "text-orange-700 dark:text-orange-300",
    border: "border-sev-2",
  },
  3: {
    level: 3,
    label: "Sev 3 - Change or question",
    short: "Sev 3",
    picker: "I have a question or change",
    firstResponse: "Avni instantly, or your Captain within 4 hours",
    resolutionTarget: "As needed",
    firstResponseS: 4 * 3600,
    resolutionS: 24 * 3600,
    solid: "bg-sev-3",
    soft: "bg-yellow-50 dark:bg-yellow-500/10",
    text: "text-yellow-700 dark:text-yellow-300",
    border: "border-sev-3",
  },
  4: {
    level: 4,
    label: "Sev 4 - Follow-up",
    short: "Sev 4",
    picker: "Refund, documents or feedback",
    firstResponse: "Tracker updates",
    resolutionTarget: "Within 48 hours",
    firstResponseS: 48 * 3600,
    resolutionS: 48 * 3600,
    solid: "bg-sev-4",
    soft: "bg-teal-wash",
    text: "text-teal-ink",
    border: "border-sev-4",
  },
};

/** Thumbs-down feedback opens a Sev 2 case with a 2-hour recovery SLA (PRD F1). */
export const FEEDBACK_RECOVERY_SLA = { firstResponseS: 2 * 3600, resolutionS: 2 * 3600 };

/** Auto-escalation (PRD C4): Captain -> duty manager at 60 s, -> senior lead at 5 min. */
export const ESCALATION = {
  toDutyManagerAfterS: 60,
  toSeniorLeadAfterS: 5 * 60,
};

export const TRACKER_STEPS = [
  { key: "received", label: "Received" },
  { key: "captain", label: "Captain on it" },
  { key: "supplier", label: "Supplier contacted" },
  { key: "fixed", label: "Fixed" },
] as const;

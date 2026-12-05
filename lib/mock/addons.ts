/** Anything the traveller can ask their Captain to arrange: activities and side quests share this shape. */
export type PriceUnit = "person" | "couple" | "family" | "group" | "day" | "entry";

export interface AddOn {
  id: string;
  name: string;
  priceInr: number;
  unit: PriceUnit;
  /** "2h", "full day", ... */
  durationLabel: string;
  /** trip day it relates to, if any */
  day?: number | null;
  /** extra pricing note, e.g. "plus drinks" */
  note?: string;
}

const UNIT_LABEL: Record<PriceUnit, string> = {
  person: "per person",
  couple: "per couple",
  family: "per family",
  group: "per group",
  day: "per day",
  entry: "entrance",
};

export const unitLabel = (u: PriceUnit) => UNIT_LABEL[u];

/** "₹500 per person (₹2,000 for 4 travellers)": the multiplied total is only shown for per-person prices. */
export function priceSentence(a: AddOn, travellers: number, format: (n: number) => string): string {
  const base = `${format(a.priceInr)} ${UNIT_LABEL[a.unit]}${a.note ? ` ${a.note}` : ""}`;
  return a.unit === "person" && travellers > 1 ? `${base} (${format(a.priceInr * travellers)} for ${travellers})` : base;
}

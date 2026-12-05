import { getDb, kvGet, kvSet } from "@/lib/offline/db";
import { requireTrip } from "@/lib/data/context";
import { computeSplit, type SplitType } from "@/lib/splits/calc";
import type { Expense, ExpenseCategory, Settlement, SplitMember, Trip } from "@/lib/types";
import { nowIso, uuid } from "@/lib/utils";

export interface Member {
  id: string;
  name: string;
  custom: boolean;
  /** children settle through a grown-up: their balance rolls into this member's */
  guardianId?: string;
}

/** Travellers come from the booking ("Aarav Sharma (8)"); friends are stored in IndexedDB. */
export function buildMembers(trip: Trip, friends: SplitMember[]): Member[] {
  const travellers: Member[] = trip.meta.traveller_names.map((raw, i) => {
    const age = /\((\d{1,2})\)/.exec(raw)?.[1];
    return {
      id: `t${i}`,
      name: raw.replace(/\s*\(\d+\)\s*/, "").trim(),
      custom: false,
      guardianId: age !== undefined && Number(age) < 18 ? "t0" : undefined,
    };
  });
  return [...travellers, ...friends.map((f) => ({ id: f.id, name: f.name, custom: true }))];
}

/**
 * Chart colours for "Where the money went". Brand lime and teal take the two spots people look at first
 * (activities, transport); the rest stay clearly different hues so the bars read at a glance. Tips moved
 * from mint to gold, which was too close to teal and lime sitting in the same chart.
 */
export const CATEGORIES: { id: ExpenseCategory; label: string; color: string }[] = [
  { id: "food", label: "Food and drinks", color: "#F59E0B" },
  { id: "transport", label: "Transport", color: "#00E8E4" },
  { id: "shopping", label: "Shopping", color: "#F472B6" },
  { id: "activities", label: "Activities", color: "#D0FF00" },
  { id: "stay", label: "Accommodation", color: "#A78BFA" },
  { id: "tips", label: "Tips", color: "#C4956A" },
  { id: "other", label: "Other", color: "#9CA3AF" },
];

export async function addExpense(input: {
  description: string;
  amount_paise: number;
  category: ExpenseCategory;
  paid_by: string;
  day_number: number;
  split_type: SplitType;
  owed: Record<string, number>;
}): Promise<Expense> {
  const trip = await requireTrip();
  const row: Expense = { id: uuid(), trip_id: trip.id, created_at: nowIso(), ...input };
  await getDb().expenses.put(row);
  return row;
}

export async function deleteExpense(id: string): Promise<void> {
  await getDb().expenses.delete(id);
}

export async function addFriend(name: string): Promise<SplitMember> {
  const trip = await requireTrip();
  const row: SplitMember = { id: `f-${uuid().slice(0, 8)}`, trip_id: trip.id, name: name.trim(), created_at: nowIso() };
  await getDb().splitMembers.put(row);
  return row;
}

export async function removeFriend(id: string): Promise<void> {
  const used = await getDb().expenses.filter((e) => e.paid_by === id || id in e.owed).count();
  if (used > 0) throw new Error("This person is part of an expense. Delete those expenses first.");
  await getDb().splitMembers.delete(id);
}

export async function recordSettlement(from: string, to: string, amount_paise: number): Promise<Settlement> {
  const trip = await requireTrip();
  const row: Settlement = { id: uuid(), trip_id: trip.id, from, to, amount_paise, created_at: nowIso() };
  await getDb().settlements.put(row);
  return row;
}

export async function removeSamples(): Promise<void> {
  const ids = (await getDb().expenses.toArray()).filter((e) => e.id.startsWith("sample-")).map((e) => e.id);
  await getDb().expenses.bulkDelete(ids);
}

/**
 * Sample expenses so the dashboard is not empty on first open. Seeded once per device (and again
 * after "Reset demo data"). They are flagged by their id so the page can offer to remove them.
 */
export async function seedSampleExpenses(trip: Trip): Promise<void> {
  const key = `splits_seeded_${trip.id}`;
  if (await kvGet<boolean>(key)) return;
  const db = getDb();
  if ((await db.expenses.count()) === 0) {
    const all = trip.meta.traveller_names.map((_, i) => `t${i}`);
    const [riya, amit, aarav, kamala] = all;
    const mk = (n: number, description: string, rupees: number, category: ExpenseCategory, paid_by: string, day: number, who: string[]): Expense => {
      const r = computeSplit(rupees * 100, { type: "equal", participants: who });
      if (!r.ok) throw new Error(r.error);
      return { id: `sample-${n}`, trip_id: trip.id, description, amount_paise: rupees * 100, category, paid_by, day_number: day, split_type: "equal", owed: r.owed, created_at: new Date(Date.now() - (10 - n) * 60_000).toISOString() };
    };
    await db.expenses.bulkPut([
      mk(1, "Vegetarian lunch at a warung, Ubud", 2400, "food", amit, 2, all),
      mk(2, "Ubud Market shopping", 3500, "shopping", riya, 2, [riya, kamala]),
      mk(3, "Spa treatment", 6000, "activities", riya, 3, [riya, amit]),
      mk(4, "Kids surf lesson", 1800, "activities", amit, 5, [aarav]),
    ]);
  }
  await kvSet(key, true);
}

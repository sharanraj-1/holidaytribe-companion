"use client";

import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getDb } from "@/lib/offline/db";
import { useDemo } from "@/lib/state/stores";
import { dateToZoned, daysBetween } from "@/lib/time/dates";
import { demoNow, totalDays } from "@/lib/time/demoClock";
import type {
  Case,
  CaseEvent,
  DayCard,
  EditRequest,
  EmergencyContact,
  EveningBrief,
  Expense,
  Feedback,
  Inclusion,
  MemoryItem,
  Message,
  ReadinessItem,
  ReelRecord,
  Review,
  Settlement,
  SplitMember,
  SyncQueueItem,
  TravellerRequest,
  Trip,
  User,
  Voucher,
  VoucherFile,
} from "@/lib/types";

/**
 * Reactive reads over IndexedDB. Convention: `null` while loading, `undefined` when not found.
 * Because every screen reads from IndexedDB, the same code serves online and offline.
 */
function useDb<T>(querier: () => Promise<T>, deps: unknown[]): T | null {
  return useLiveQuery(querier, deps, null as T | null) as T | null;
}

export function useTrip(): Trip | undefined | null {
  return useDb(async () => (await getDb().trips.toCollection().first()) ?? undefined, []);
}

export function useUsers(): Record<string, User> | null {
  const rows = useDb(() => getDb().users.toArray(), []);
  return useMemo(() => (rows ? Object.fromEntries(rows.map((u) => [u.id, u])) : null), [rows]);
}

export function useCaptain(): { captain?: User; duty?: User; senior?: User } | null {
  const users = useUsers();
  const trip = useTrip();
  return useMemo(() => {
    if (!users || !trip) return null;
    return {
      captain: users[trip.captain_id],
      duty: users[trip.duty_captain_id],
      senior: Object.values(users).find((u) => u.role === "admin"),
    };
  }, [users, trip]);
}

export function useDayCards(): DayCard[] | null {
  return useDb(() => getDb().dayCards.orderBy("day_number").toArray(), []);
}

export function useDayCard(n: number): DayCard | undefined | null {
  return useDb(async () => (await getDb().dayCards.where("day_number").equals(n).first()) ?? undefined, [n]);
}

export function useInclusions(): Inclusion[] | null {
  return useDb(async () => {
    const rows = await getDb().inclusions.toArray();
    return rows.sort((a, b) => (a.day_number ?? 99) - (b.day_number ?? 99));
  }, []);
}

export function useVouchers(): Voucher[] | null {
  return useDb(async () => {
    const rows = await getDb().vouchers.toArray();
    return rows.sort((a, b) => (a.day_number ?? 99) - (b.day_number ?? 99) || a.title.localeCompare(b.title));
  }, []);
}

export function useVoucher(id: string): Voucher | undefined | null {
  return useDb(async () => (await getDb().vouchers.get(id)) ?? undefined, [id]);
}

export function useVoucherFile(id: string): VoucherFile | undefined | null {
  return useDb(async () => (await getDb().voucherFiles.get(id)) ?? undefined, [id]);
}

export function useVoucherFileIds(): Set<string> | null {
  const keys = useDb(() => getDb().voucherFiles.toCollection().primaryKeys(), []);
  return useMemo(() => (keys ? new Set(keys as string[]) : null), [keys]);
}

export function useReadiness(): ReadinessItem[] | null {
  return useDb(() => getDb().readinessItems.toArray(), []);
}

export function useEmergencyContacts(): EmergencyContact[] | null {
  return useDb(async () => (await getDb().emergencyContacts.toArray()).sort((a, b) => a.sort - b.sort), []);
}

export function useCases(): Case[] | null {
  return useDb(async () => (await getDb().cases.orderBy("created_at").reverse().toArray()), []);
}

export function useCase(id: string | null): Case | undefined | null {
  return useDb(async () => (id ? ((await getDb().cases.get(id)) ?? undefined) : undefined), [id]);
}

export function useCaseEvents(caseId: string | null): CaseEvent[] | null {
  return useDb(async () => (caseId ? getDb().caseEvents.where("case_id").equals(caseId).sortBy("created_at") : []), [caseId]);
}

export function useAllCaseEvents(): CaseEvent[] | null {
  return useDb(() => getDb().caseEvents.toArray(), []);
}

export function useMessages(): Message[] | null {
  return useDb(() => getDb().messages.orderBy("created_at").toArray(), []);
}

export function useEditRequests(): EditRequest[] | null {
  return useDb(async () => (await getDb().editRequests.orderBy("created_at").reverse().toArray()), []);
}

export function useEditRequest(id: string | null): EditRequest | undefined | null {
  return useDb(async () => (id ? ((await getDb().editRequests.get(id)) ?? undefined) : undefined), [id]);
}

export function useFeedbackList(): Feedback[] | null {
  return useDb(() => getDb().feedback.toArray(), []);
}

export function useReviews(): Review[] | null {
  return useDb(() => getDb().reviews.toArray(), []);
}

export function useEveningBrief(day: number | null): EveningBrief | undefined | null {
  return useDb(async () => (day ? ((await getDb().eveningBriefs.where("day_number").equals(day).first()) ?? undefined) : undefined), [day]);
}

export function useSyncQueue(): SyncQueueItem[] | null {
  return useDb(() => getDb().syncQueue.orderBy("created_at").toArray(), []);
}

export function useMemories(): MemoryItem[] | null {
  return useDb(() => getDb().memories.orderBy("taken_at").toArray(), []);
}

export function useReels(): ReelRecord[] | null {
  return useDb(async () => (await getDb().reels.orderBy("created_at").reverse().toArray()), []);
}

export function useExpenses(): Expense[] | null {
  return useDb(async () => (await getDb().expenses.orderBy("created_at").reverse().toArray()), []);
}

export function useSplitMembers(): SplitMember[] | null {
  return useDb(() => getDb().splitMembers.orderBy("created_at").toArray(), []);
}

export function useSettlements(): Settlement[] | null {
  return useDb(() => getDb().settlements.orderBy("created_at").toArray(), []);
}

export function useRequests(): TravellerRequest[] | null {
  return useDb(async () => (await getDb().requests.orderBy("created_at").reverse().toArray()), []);
}

export function usePendingSyncCount(): number {
  const q = useSyncQueue();
  return q ? q.filter((i) => i.status !== "synced").length : 0;
}

/** Open Sev-1/2 case check (used to suppress review/upsell prompts). */
export function useHasOpenSevereCase(): boolean {
  const cases = useCases();
  return Boolean(cases?.some((c) => c.severity <= 2 && c.status !== "resolved" && c.status !== "closed"));
}

// ---------------------------------------------------------------- demo clock
export interface TripClock {
  now: Date;
  /** Day number of the trip "today" at the destination; null before departure */
  currentDay: number | null;
  dayCount: number;
  phase: "before" | "during" | "after";
  daysToDeparture: number;
  localHour: number;
  localYmd: string;
}

/** Ticking clock honouring the demo phase. Re-renders every 15 seconds. */
export function useTripClock(): TripClock | null {
  const trip = useTrip();
  const phase = useDemo((s) => s.phase);
  const setAt = useDemo((s) => s.phaseSetAt);
  const offset = useDemo((s) => s.clockOffsetMs);
  const [, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);

  if (!trip) return null;
  const now = demoNow(trip, phase, setAt, offset);
  const local = dateToZoned(now, trip.timezone);
  const dayCount = totalDays(trip);
  const n = daysBetween(trip.start_date, local.ymd) + 1;
  return {
    now,
    currentDay: n >= 1 ? Math.min(n, dayCount) : null,
    dayCount,
    phase: n < 1 ? "before" : n > dayCount ? "after" : "during",
    daysToDeparture: daysBetween(local.ymd, trip.start_date),
    localHour: local.hour,
    localYmd: local.ymd,
  };
}

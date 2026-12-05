import { getDb, kvGet, kvSet, resetDb } from "@/lib/offline/db";
import { fetchTripPack } from "./repository";
import { addDays, daysBetween } from "@/lib/time/dates";
import { phaseStartDate, type DemoPhase } from "@/lib/time/demoClock";
import { useDemo } from "@/lib/state/stores";

/**
 * Loads the trip into IndexedDB the first time the app runs (the "first sync"), then keeps the
 * trip dates in step with the chosen demo phase. Everything after this reads from IndexedDB,
 * which is why the app keeps working with no connection.
 */
let seeding: Promise<void> | null = null;

export function ensureSeeded(phase: DemoPhase): Promise<void> {
  if (!seeding) {
    seeding = doSeed(phase).finally(() => {
      seeding = null;
    });
  }
  return seeding;
}

async function doSeed(phase: DemoPhase): Promise<void> {
  const db = getDb();
  const count = await db.trips.count();
  if (count === 0) {
    const data = await fetchTripPack(phase);
    await db.transaction(
      "rw",
      [db.users, db.trips, db.inclusions, db.dayCards, db.vouchers, db.readinessItems, db.emergencyContacts, db.eveningBriefs, db.kv],
      async () => {
        await db.users.bulkPut(data.users);
        await db.trips.put(data.trip);
        await db.inclusions.bulkPut(data.inclusions);
        await db.dayCards.bulkPut(data.dayCards);
        await db.vouchers.bulkPut(data.vouchers);
        await db.readinessItems.bulkPut(data.readinessItems);
        await db.emergencyContacts.bulkPut(data.emergencyContacts);
        await db.eveningBriefs.bulkPut(data.eveningBriefs);
        await db.kv.put({ key: "phase_applied", value: phase });
      },
    );
    return;
  }
  const applied = await kvGet<DemoPhase>("phase_applied");
  if (applied !== phase) await applyPhase(phase);
}

/** Shift trip and day-card dates so "today" matches the chosen demo phase. */
export async function applyPhase(phase: DemoPhase): Promise<void> {
  const db = getDb();
  const trip = await db.trips.toCollection().first();
  if (!trip) return;
  const newStart = phaseStartDate(phase);
  const shift = daysBetween(trip.start_date, newStart);
  await db.transaction("rw", [db.trips, db.dayCards, db.kv], async () => {
    if (shift !== 0) {
      await db.trips.update(trip.id, {
        start_date: newStart,
        end_date: addDays(trip.end_date, shift),
        status: phase === "pre" ? "upcoming" : "active",
        updated_at: new Date().toISOString(),
      });
      const cards = await db.dayCards.where("trip_id").equals(trip.id).toArray();
      await Promise.all(cards.map((c) => db.dayCards.update(c.id, { date: addDays(c.date, shift) })));
    } else {
      await db.trips.update(trip.id, { status: phase === "pre" ? "upcoming" : "active" });
    }
    await db.kv.put({ key: "phase_applied", value: phase });
  });
}

/** Wipes local data and re-seeds from the mock backend. */
export async function resetDemoData(): Promise<void> {
  await resetDb();
  const phase = useDemo.getState().phase;
  seeding = null;
  await ensureSeeded(phase);
  await kvSet("reset_at", new Date().toISOString());
}

import { getDb } from "@/lib/offline/db";
import { requireTrip } from "@/lib/data/context";
import type { TravellerRequest, TravellerRequestType } from "@/lib/types";
import { nowIso, uuid } from "@/lib/utils";

/**
 * Add-on, surprise and pro-reel requests. They are written to IndexedDB only: there is no backend
 * queue for them yet, so nothing reaches a Captain and nothing is booked. The UI says so.
 * Throws if the write fails, so callers show an error rather than a success message.
 */
export async function saveRequest(input: {
  type: TravellerRequestType;
  ref: string;
  title: string;
  day_number?: number | null;
  details?: TravellerRequest["details"];
}): Promise<TravellerRequest> {
  const trip = await requireTrip();
  const db = getDb();
  const existing = (await db.requests.where("ref").equals(input.ref).toArray()).find((r) => r.type === input.type && r.status === "saved_on_device");
  if (existing) return existing;
  const row: TravellerRequest = {
    id: uuid(),
    trip_id: trip.id,
    type: input.type,
    ref: input.ref,
    title: input.title,
    day_number: input.day_number ?? null,
    details: input.details ?? {},
    status: "saved_on_device",
    created_at: nowIso(),
  };
  await db.requests.put(row);
  return row;
}

export async function cancelRequest(id: string): Promise<void> {
  await getDb().requests.update(id, { status: "cancelled" });
}

export function activeRequestFor(requests: TravellerRequest[] | null, type: TravellerRequestType, ref: string): TravellerRequest | undefined {
  return requests?.find((r) => r.type === type && r.ref === ref && r.status === "saved_on_device");
}

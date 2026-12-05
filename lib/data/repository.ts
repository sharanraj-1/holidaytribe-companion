import { getDataClient } from "@/lib/supabase/client";
import { setMockPhase } from "@/lib/supabase/mockClient";
import type { TripData } from "@/lib/mock/tripData";
import { MOCK_TRIP_ID } from "@/lib/supabase/mockClient";
import type { DemoPhase } from "@/lib/time/demoClock";
import type {
  DayCard,
  EmergencyContact,
  EveningBrief,
  Inclusion,
  ReadinessItem,
  Trip,
  User,
  Voucher,
} from "@/lib/types";

/**
 * Trip pack fetch (TECHNICAL_ARCHITECTURE.md section 6.3, step 1). Goes through the data client
 * so the same code works against the in-bundle mock and a real Supabase project.
 */
export async function fetchTripPack(phase: DemoPhase, tripId: string = MOCK_TRIP_ID): Promise<TripData> {
  setMockPhase(phase);
  const client = getDataClient();

  const [trip, users, inclusions, dayCards, vouchers, readiness, contacts, briefs] = await Promise.all([
    client.from("trips").select("*").eq("id", tripId).single(),
    client.from("users").select("*"),
    client.from("inclusions").select("*").eq("trip_id", tripId),
    client.from("day_cards").select("*").eq("trip_id", tripId).order("day_number"),
    client.from("vouchers").select("*").eq("trip_id", tripId),
    client.from("readiness_items").select("*").eq("trip_id", tripId),
    client.from("emergency_contacts").select("*").eq("trip_id", tripId),
    client.from("evening_briefs").select("*").eq("trip_id", tripId),
  ]);

  const firstError = [trip, users, inclusions, dayCards, vouchers, readiness, contacts, briefs].find((r) => r.error);
  if (firstError?.error) throw new Error(`Could not load your trip: ${firstError.error.message}`);

  return {
    trip: trip.data as unknown as Trip,
    users: (users.data ?? []) as unknown as User[],
    inclusions: (inclusions.data ?? []) as unknown as Inclusion[],
    dayCards: (dayCards.data ?? []) as unknown as DayCard[],
    vouchers: (vouchers.data ?? []) as unknown as Voucher[],
    readinessItems: (readiness.data ?? []) as unknown as ReadinessItem[],
    emergencyContacts: (contacts.data ?? []) as unknown as EmergencyContact[],
    eveningBriefs: (briefs.data ?? []) as unknown as EveningBrief[],
  };
}

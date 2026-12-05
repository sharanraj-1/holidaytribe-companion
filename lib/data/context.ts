import { getDb } from "@/lib/offline/db";
import { useDemo, useSession } from "@/lib/state/stores";
import { dateToZoned, daysBetween } from "@/lib/time/dates";
import { demoNow, totalDays } from "@/lib/time/demoClock";
import type { AvniContext } from "@/lib/avni/respond";
import type { Trip, User } from "@/lib/types";
import { IDS } from "@/lib/mock/tripData";

/** Non-hook accessors used by data actions (which run outside React). */

export async function requireTrip(): Promise<Trip> {
  const trip = await getDb().trips.toCollection().first();
  if (!trip) throw new Error("Your trip has not loaded yet. Please try again in a moment.");
  return trip;
}

export function currentUserId(): string {
  return useSession.getState().user?.id ?? IDS.riya;
}

export function currentUserName(): string {
  return useSession.getState().user?.name ?? "Riya Sharma";
}

export function currentSimMode() {
  return useDemo.getState().simMode;
}

export function tripNow(trip: Trip): Date {
  const { phase, phaseSetAt, clockOffsetMs } = useDemo.getState();
  return demoNow(trip, phase, phaseSetAt, clockOffsetMs);
}

export function tripLocalHour(trip: Trip): number {
  return dateToZoned(tripNow(trip), trip.timezone).hour;
}

export function tripCurrentDay(trip: Trip): number | null {
  const local = dateToZoned(tripNow(trip), trip.timezone);
  const n = daysBetween(trip.start_date, local.ymd) + 1;
  if (n < 1) return null;
  return Math.min(n, totalDays(trip));
}

export async function getAvniContext(): Promise<AvniContext> {
  const db = getDb();
  const trip = await requireTrip();
  const [users, cards, inclusions] = await Promise.all([db.users.toArray(), db.dayCards.orderBy("day_number").toArray(), db.inclusions.toArray()]);
  const byId = new Map<string, User>(users.map((u) => [u.id, u]));
  const captain = byId.get(trip.captain_id);
  const duty = byId.get(trip.duty_captain_id);
  return {
    traveller_first_name: currentUserName().split(" ")[0],
    captain: { name: captain?.full_name ?? "your Captain", phone: captain?.phone ?? trip.meta.support_phone_24x7 },
    duty_captain: { name: duty?.full_name ?? "the duty captain" },
    support_phone: trip.meta.support_phone_24x7,
    sos_sms_number: trip.meta.sos_sms_number,
    hotel_address_local: trip.meta.hotel_address_local,
    current_day: tripCurrentDay(trip),
    day_count: totalDays(trip),
    days: cards.map((c) => ({
      day_number: c.day_number,
      date: c.date,
      title: c.title,
      weather_summary: c.weather_summary,
      items: c.items.map((i) => ({
        time: i.time,
        title: i.title,
        type: i.type,
        included: i.included,
        driver_name: i.driver_name,
        driver_phone: i.driver_phone,
        meal: i.meal,
        address_local: i.address_local_script,
      })),
    })),
    inclusions: inclusions.map((i) => ({ day_number: i.day_number, category: i.category, description: i.description })),
  };
}

/** Optional location for SOS cases. Never throws: a denied permission just means no location. */
export function getLocation(timeoutMs = 4000): Promise<{ lat: number; lng: number } | undefined> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return resolve(undefined);
    const timer = setTimeout(() => resolve(undefined), timeoutMs + 500);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        clearTimeout(timer);
        resolve(undefined);
      },
      { timeout: timeoutMs, maximumAge: 60_000, enableHighAccuracy: false },
    );
  });
}

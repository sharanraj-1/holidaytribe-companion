import { buildTripData } from "@/lib/mock/tripData";
import { jsonError, jsonOk } from "@/lib/server/http";
import { verifyToken } from "@/lib/server/sign";

export const dynamic = "force-dynamic";

interface SharePayload extends Record<string, unknown> {
  tid: string;
  start: string;
  scope: string;
  exp: number;
}

/**
 * GET /api/share/:token
 * Read-only trip view for family members. Returns day cards, voucher details (no QR data),
 * Captain contact and emergency numbers. Prototype: served from the seeded dataset, so edits
 * made inside the app are not reflected here.
 */
export async function GET(_req: Request, { params }: { params: { token: string } }) {
  const payload = verifyToken<SharePayload>(decodeURIComponent(params.token));
  if (!payload || payload.scope !== "family_viewer") {
    return jsonError(404, "invalid_link", "This family link is not valid.");
  }
  if (Date.now() > payload.exp) {
    return jsonError(410, "expired_link", "This family link has expired. Ask for a new one.");
  }

  const data = buildTripData(payload.start, new Date().toISOString());
  const captain = data.users.find((u) => u.id === data.trip.captain_id);
  return jsonOk({
    trip: {
      title: data.trip.title,
      destination: data.trip.destination,
      start_date: data.trip.start_date,
      end_date: data.trip.end_date,
      booking_id: data.trip.booking_id,
      traveller_names: data.trip.meta.traveller_names,
      timezone: data.trip.timezone,
    },
    captain: captain && { name: captain.full_name, phone: captain.phone, languages: captain.languages },
    day_cards: data.dayCards,
    vouchers: data.vouchers.map(({ qr_data: _qr, ...v }) => v),
    emergency_contacts: data.emergencyContacts,
    expires_at: new Date(payload.exp).toISOString(),
  });
}

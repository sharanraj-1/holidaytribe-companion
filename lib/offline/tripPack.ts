import { getDb } from "@/lib/offline/db";
import { isOnlineNow } from "@/lib/state/stores";
import type { Trip, Voucher, VoucherFile } from "@/lib/types";
import { OfflineError } from "@/lib/api/client";

/**
 * Offline trip pack (TECHNICAL_ARCHITECTURE.md section 6.3).
 * Day cards, inclusions and contacts are already in IndexedDB after the first sync, so the pack
 * adds the binary voucher documents and warms the service-worker page cache.
 */
export const APP_ROUTES = [
  "/",
  "/vouchers",
  "/help",
  "/edit",
  "/feedback",
  "/brief",
  "/checklist",
  "/promise-lock",
  "/contacts",
  "/review",
  "/share",
  "/more",
  "/timeline",
  "/forex",
  "/activities",
  "/quests",
  "/surprise",
  "/splits",
  "/memories",
  "/case",
  "/demo",
  "/captain",
  "/offline",
];

export type PackProgress = { step: string; done: number; total: number };

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Placeholder voucher document (the real product would store the supplier's PDF). */
export function renderVoucherSvg(v: Voucher, trip: Trip): string {
  const lines = [
    v.meta.supplier,
    v.meta.time ? `Time: ${v.meta.time}` : "",
    v.meta.contact_name ? `Contact: ${v.meta.contact_name} ${v.meta.contact_phone ?? ""}` : "",
    v.meta.address_local_script ? `Address: ${v.meta.address_local_script}` : "",
    v.meta.notes ?? "",
  ].filter(Boolean);
  const wrapped: string[] = [];
  for (const l of lines) {
    const words = l.split(" ");
    let cur = "";
    for (const w of words) {
      if ((cur + " " + w).trim().length > 62) {
        wrapped.push(cur);
        cur = w;
      } else cur = (cur + " " + w).trim();
    }
    if (cur) wrapped.push(cur);
  }
  const body = wrapped
    .slice(0, 12)
    .map((l, i) => `<text x="40" y="${150 + i * 24}" font-size="15" fill="#1B2B4B">${esc(l)}</text>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" font-family="Inter,Arial,sans-serif">
<rect width="640" height="480" fill="#FAF7F2"/><rect width="640" height="88" fill="#1B2B4B"/>
<text x="40" y="42" font-size="12" fill="#C4956A" letter-spacing="2">HOLIDAY TRIBE VOUCHER (PROTOTYPE COPY)</text>
<text x="40" y="70" font-size="20" fill="#FFFFFF" font-weight="600">${esc(v.title)}</text>
<text x="40" y="118" font-size="13" fill="#85603F">Booking ${esc(trip.booking_id)}  |  Ref ${esc(v.meta.reference)}  |  ${v.meta.pax} travellers  |  v${v.meta.version}</text>
${body}
<rect x="0" y="444" width="640" height="36" fill="#C4956A"/><text x="40" y="467" font-size="12" fill="#1B2B4B">Already paid in full. Do not pay extra on site.</text>
</svg>`;
}

async function warmRoutes(routes: string[], onProgress?: (p: PackProgress) => void): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  let done = 0;
  for (const route of routes) {
    try {
      await fetch(route, { credentials: "same-origin" });
    } catch {
      // Best effort: a failed warm-up only means that page will not be cached yet
    }
    done += 1;
    onProgress?.({ step: "Saving screens", done, total: routes.length });
  }
}

export async function downloadTripPack(onProgress?: (p: PackProgress) => void): Promise<{ files: number }> {
  if (!isOnlineNow()) throw new OfflineError("Connect to Wi-Fi or mobile data to download your trip pack.");
  const db = getDb();
  const trip = await db.trips.toCollection().first();
  if (!trip) throw new Error("No trip loaded yet");

  const vouchers = await db.vouchers.where("trip_id").equals(trip.id).toArray();
  const ready = vouchers.filter((v) => v.status === "ready");
  let done = 0;
  for (const v of ready) {
    const svg = renderVoucherSvg(v, trip);
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const file: VoucherFile = {
      voucher_id: v.id,
      blob,
      content_type: blob.type,
      downloaded_at: new Date().toISOString(),
    };
    await db.voucherFiles.put(file);
    done += 1;
    onProgress?.({ step: "Saving vouchers", done, total: ready.length });
  }

  const dayRoutes = (await db.dayCards.toArray()).map((d) => `/day/${d.day_number}`);
  const voucherRoutes = vouchers.map((v) => `/voucher/${v.id}`);
  await warmRoutes([...APP_ROUTES, ...dayRoutes, ...voucherRoutes], onProgress);

  const at = new Date().toISOString();
  await db.trips.update(trip.id, { trip_pack_ready: true, trip_pack_ready_at: at });
  return { files: ready.length };
}

import { getDb } from "@/lib/offline/db";
import { addDays } from "@/lib/time/dates";
import type { EditRequest, Voucher } from "@/lib/types";
import { nowIso, uuid } from "@/lib/utils";

/**
 * The "agent processes" step of a booking edit: writes the accepted change into the Promise
 * Lock (inclusions), day cards and vouchers, and issues new vouchers where needed.
 * Called by the simulated ops runner (auto mode) or by the Captain Console (manual approval).
 */
/** `inclusion_id` is not an indexed column, and the voucher set is tiny, so filter in memory. */
async function vouchersFor(inclusionId: string): Promise<Voucher[]> {
  return (await getDb().vouchers.toArray()).filter((v) => v.inclusion_id === inclusionId);
}

export async function applyEdit(er: EditRequest, decidedBy: string): Promise<void> {
  const db = getDb();
  const quote = er.quote;
  if (!quote) throw new Error("This request has no quote to apply");
  const at = nowIso();

  await db.transaction("rw", [db.inclusions, db.dayCards, db.vouchers, db.trips, db.editRequests], async () => {
    const inc = er.target_inclusion_id ? await db.inclusions.get(er.target_inclusion_id) : undefined;
    const cards = await db.dayCards.toArray();

    const touchItems = async (match: (itemInc?: string, itemVoucher?: string) => boolean, patch: (item: (typeof cards)[number]["items"][number]) => void) => {
      for (const card of cards) {
        let changed = false;
        const items = card.items.map((item) => {
          if (match(item.inclusion_id, item.voucher_id)) {
            const copy = { ...item };
            patch(copy);
            changed = true;
            return copy;
          }
          return item;
        });
        if (changed) await db.dayCards.update(card.id, { items, updated_at: at });
      }
    };

    switch (er.option_id) {
      case "pool_villa": {
        if (!inc) break;
        const to = quote.promise_changes[0]?.to ?? inc.description;
        await db.inclusions.update(inc.id, {
          description: to,
          details: { ...inc.details, room_type: "Pool Villa with private plunge pool", price_inr: quote.new_price_inr, version: (inc.details.version ?? 1) + 1 },
          traveller_confirmed: null,
          confirmed_at: undefined,
        });
        await touchItems(
          (i) => i === inc.id,
          (item) => {
            if (item.description) item.description = item.description.replace(/Deluxe Garden Room|Family Room with garden view|Family Room, garden view/i, "Pool Villa with private plunge pool");
          },
        );
        const vouchers = await vouchersFor(inc.id);
        for (const v of vouchers) {
          await db.vouchers.update(v.id, {
            title: v.title,
            meta: { ...v.meta, version: v.meta.version + 1, notes: `UPDATED: Pool Villa with private plunge pool. ${v.meta.notes ?? ""}` },
            qr_data: v.qr_data ? `${v.qr_data}|v${v.meta.version + 1}` : v.qr_data,
            updated_at: at,
          });
        }
        break;
      }

      case "swing_waterfall":
      case "rafting": {
        if (!inc) break;
        await db.inclusions.update(inc.id, {
          description: quote.title,
          details: { ...inc.details, price_inr: quote.new_price_inr, version: (inc.details.version ?? 1) + 1 },
          traveller_confirmed: null,
          confirmed_at: undefined,
        });
        const oldVouchers = await vouchersFor(inc.id);
        const old = oldVouchers[0];
        const newId = uuid();
        const fresh: Voucher = {
          id: newId,
          trip_id: er.trip_id,
          inclusion_id: inc.id,
          day_number: inc.day_number,
          title: `Activity voucher: ${quote.title}`,
          type: "voucher",
          status: "ready",
          qr_data: `HT|NEW|${newId.slice(0, 8)}|${er.option_id}`,
          meta: {
            reference: `HTV-EDIT-${newId.slice(0, 4).toUpperCase()}`,
            supplier: "Issued after your booking change",
            pax: old?.meta.pax ?? 4,
            contact_name: old?.meta.contact_name,
            contact_phone: old?.meta.contact_phone,
            address_local_script: old?.meta.address_local_script,
            address_english: old?.meta.address_english,
            time: old?.meta.time,
            notes: `Replaces your earlier voucher. ${quote.supplier_note}`,
            version: 1,
          },
          created_at: at,
          updated_at: at,
        };
        await db.vouchers.put(fresh);
        for (const v of oldVouchers) await db.vouchers.update(v.id, { status: "cancelled", updated_at: at });
        const oldIds = new Set(oldVouchers.map((v) => v.id));
        await touchItems(
          (i, vch) => i === inc.id || (vch !== undefined && oldIds.has(vch)),
          (item) => {
            item.voucher_id = newId;
            if (item.inclusion_id === inc.id) item.title = quote.title;
          },
        );
        break;
      }

      case "jain_veg": {
        if (!inc) break;
        await db.inclusions.update(inc.id, {
          description: `${inc.description} (strict Jain)`,
          details: { ...inc.details, veg: true, jain: true, version: (inc.details.version ?? 1) + 1 },
          traveller_confirmed: null,
          confirmed_at: undefined,
        });
        await touchItems(
          (i) => i === inc.id,
          (item) => {
            item.title = `${item.title} (strict Jain)`;
            if (item.meal) item.meal = { ...item.meal, veg: true };
          },
        );
        break;
      }

      case "candlelight_dinner": {
        if (!inc) break;
        await db.inclusions.update(inc.id, {
          description: "Private candlelight dinner, set vegetarian menu for 4",
          details: { ...inc.details, price_inr: quote.new_price_inr, version: (inc.details.version ?? 1) + 1 },
          traveller_confirmed: null,
          confirmed_at: undefined,
        });
        await touchItems(
          (i) => i === inc.id,
          (item) => {
            item.title = "Private candlelight dinner";
            item.description = "Set vegetarian menu for your family. Included in your change.";
          },
        );
        break;
      }

      case "plus_one_day": {
        const trip = await db.trips.toCollection().first();
        if (trip) {
          await db.trips.update(trip.id, { start_date: addDays(trip.start_date, 1), end_date: addDays(trip.end_date, 1), updated_at: at });
          for (const c of cards) await db.dayCards.update(c.id, { date: addDays(c.date, 1), updated_at: at });
        }
        break;
      }

      case "cancel_service": {
        if (!inc) break;
        await db.inclusions.update(inc.id, {
          description: `Cancelled: ${inc.description}`,
          details: { ...inc.details, cancelled: true },
          traveller_confirmed: null,
        });
        const vouchers = await vouchersFor(inc.id);
        for (const v of vouchers) await db.vouchers.update(v.id, { status: "cancelled", updated_at: at });
        await touchItems(
          (i) => i === inc.id,
          (item) => {
            item.included = false;
            item.title = `Cancelled: ${item.title}`;
          },
        );
        break;
      }
    }

    await db.editRequests.update(er.id, { status: "applied", applied_at: at, decided_by: decidedBy, updated_at: at });
  });
}

export async function denyEdit(er: EditRequest, reason: string, decidedBy: string): Promise<void> {
  await getDb().editRequests.update(er.id, {
    status: "rejected",
    decline_reason: reason,
    decided_by: decidedBy,
    updated_at: nowIso(),
  });
}

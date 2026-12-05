import { getDb } from "@/lib/offline/db";
import { requireTrip } from "@/lib/data/context";
import { dateToZoned, daysBetween } from "@/lib/time/dates";
import { totalDays } from "@/lib/time/demoClock";
import type { MemoryItem, Trip } from "@/lib/types";
import { errorMessage, nowIso, uuid } from "@/lib/utils";

export const MAX_VIDEO_BYTES = 150 * 1024 * 1024;
const MAX_IMAGE_EDGE = 2000;

export interface AddOutcome {
  added: MemoryItem[];
  failed: { name: string; reason: string }[];
}

/** Which trip day (1-based) a timestamp falls on at the destination, or null if it is outside the trip. */
export function dayForInstant(trip: Pick<Trip, "start_date" | "end_date" | "timezone">, at: Date): number | null {
  const n = daysBetween(trip.start_date, dateToZoned(at, trip.timezone).ymd) + 1;
  return n >= 1 && n <= totalDays(trip) ? n : null;
}

/**
 * Where a new photo or video goes.
 * 1. The traveller is looking at a Day tab: it goes to that day.
 * 2. Otherwise the file's own timestamp decides, if it falls inside the trip.
 * 3. Otherwise "now" in the demo world (the trip clock) decides, clamped to the trip.
 */
export function resolveDay(opts: { trip: Trip; tabDay: number | null; fileTime: Date; tripNow: Date }): { day: number; takenAt: Date } {
  const { trip, tabDay, fileTime, tripNow } = opts;
  const count = totalDays(trip);
  const fileDay = dayForInstant(trip, fileTime);
  const takenAt = fileDay ? fileTime : tripNow;
  if (tabDay) return { day: Math.min(Math.max(tabDay, 1), count), takenAt };
  if (fileDay) return { day: fileDay, takenAt };
  const nowDay = daysBetween(trip.start_date, dateToZoned(tripNow, trip.timezone).ymd) + 1;
  return { day: Math.min(Math.max(nowDay, 1), count), takenAt };
}

/** Shrink big phone photos so a few dozen fit comfortably in IndexedDB and reels render quickly. */
async function prepareImage(file: File): Promise<{ blob: Blob; mime: string }> {
  try {
    const bmp = await createImageBitmap(file);
    const edge = Math.max(bmp.width, bmp.height);
    if (edge <= MAX_IMAGE_EDGE && file.size < 3 * 1024 * 1024) {
      bmp.close();
      return { blob: file, mime: file.type || "image/jpeg" };
    }
    const scale = Math.min(1, MAX_IMAGE_EDGE / edge);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.86));
    if (blob) return { blob, mime: "image/jpeg" };
  } catch {
    /* fall through: keep the original file, the browser may still be able to show it */
  }
  return { blob: file, mime: file.type || "image/jpeg" };
}

export async function addMemoryFiles(files: File[], tabDay: number | null, tripNow: Date): Promise<AddOutcome> {
  const trip = await requireTrip();
  const out: AddOutcome = { added: [], failed: [] };
  for (const file of files) {
    try {
      const isVideo = file.type.startsWith("video/");
      const isImage = file.type.startsWith("image/");
      if (!isVideo && !isImage) throw new Error("This file type is not a photo or video.");
      if (isVideo && file.size > MAX_VIDEO_BYTES) throw new Error(`Video is larger than ${MAX_VIDEO_BYTES / 1024 / 1024} MB. Trim it first.`);
      const { blob, mime } = isVideo ? { blob: file as Blob, mime: file.type } : await prepareImage(file);
      const { day, takenAt } = resolveDay({ trip, tabDay, fileTime: new Date(file.lastModified || Date.now()), tripNow });
      const row: MemoryItem = {
        id: uuid(),
        trip_id: trip.id,
        kind: isVideo ? "video" : "photo",
        blob,
        mime,
        name: file.name || (isVideo ? "video" : "photo"),
        taken_at: takenAt.toISOString(),
        day_number: day,
        created_at: nowIso(),
      };
      await getDb().memories.put(row);
      out.added.push(row);
    } catch (err) {
      const reason = err instanceof DOMException && err.name === "QuotaExceededError" ? "This phone is out of storage space." : errorMessage(err);
      out.failed.push({ name: file.name || "file", reason });
    }
  }
  return out;
}

export async function deleteMemory(id: string): Promise<void> {
  await getDb().memories.delete(id);
}

export async function deleteReel(id: string): Promise<void> {
  await getDb().reels.delete(id);
}

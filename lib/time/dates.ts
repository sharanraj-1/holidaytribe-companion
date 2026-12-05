/** Timezone-light date helpers. Destination offsets are fixed (Bali has no DST). */

const TZ_OFFSET_MIN: Record<string, number> = {
  "Asia/Makassar": 480, // Bali, WITA UTC+8
  "Asia/Kolkata": 330, // India, IST UTC+5:30
};

export function tzOffsetMinutes(tz: string): number {
  return TZ_OFFSET_MIN[tz] ?? 0;
}

function parseYmd(ymd: string): { y: number; m: number; d: number } {
  const [y, m, d] = ymd.split("-").map(Number);
  return { y, m, d };
}

export function ymdFromDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Local (device) calendar date today. */
export function todayYmd(): string {
  return ymdFromDate(new Date());
}

export function addDays(ymd: string, n: number): string {
  const { y, m, d } = parseYmd(ymd);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function daysBetween(a: string, b: string): number {
  const pa = parseYmd(a);
  const pb = parseYmd(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86_400_000);
}

/** Convert a destination-local calendar date + HH:mm into a real instant. */
export function zonedToDate(ymd: string, hm: string, tz: string): Date {
  const { y, m, d } = parseYmd(ymd);
  const [hh, mm] = hm.split(":").map(Number);
  const utcMs = Date.UTC(y, m - 1, d, hh, mm) - tzOffsetMinutes(tz) * 60_000;
  return new Date(utcMs);
}

/** Destination-local wall clock for an instant. */
export function dateToZoned(date: Date, tz: string): { ymd: string; hm: string; hour: number; minute: number } {
  const shifted = new Date(date.getTime() + tzOffsetMinutes(tz) * 60_000);
  const ymd = `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(shifted.getUTCDate()).padStart(2, "0")}`;
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  return { ymd, hm: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`, hour, minute };
}

export function formatDay(ymd: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  const { y, m, d } = parseYmd(ymd);
  return new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatDateRange(start: string, end: string): string {
  const s = formatDay(start, { day: "numeric", month: "short" });
  const e = formatDay(end, { day: "numeric", month: "short", year: "numeric" });
  return `${s} - ${e}`;
}

/** "5:30 pm" for an ISO timestamp, rendered in the given timezone (default device). */
export function formatClock(iso: string | Date, tz?: string): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: tz,
  })
    .format(date)
    .replace(/\s?(am|pm)/i, (s) => ` ${s.trim().toLowerCase()}`);
}

export function formatDateTime(iso: string | Date, tz?: string): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: tz,
  }).format(date);
}

/** "08:30" -> "8:30 am" */
export function formatHm(hm: string): string {
  const [h, m] = hm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

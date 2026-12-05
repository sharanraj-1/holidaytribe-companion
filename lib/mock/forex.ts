/**
 * Static, indicative exchange rates for the Bali demo trip. There is no rates API behind this
 * (prototype scope): the numbers never change, and the UI says so. Replace RATES / RATES_AS_OF with a
 * server fetch when a real source is chosen.
 */
export type ForeignCode = "INR" | "USD" | "EUR";
export type CurrencyCode = ForeignCode | "IDR";

/** Indonesian rupiah you get for one unit of the foreign currency. */
export const RATES: Record<ForeignCode, number> = {
  INR: 195,
  USD: 15_800,
  EUR: 17_200,
};

/** Fixed on purpose so the demo is repeatable. Shown to the traveller as "static prototype rate". */
export const RATES_AS_OF = "2026-12-05T03:30:00.000Z";

export const CURRENCIES: Record<CurrencyCode, { name: string; symbol: string; locale: string; decimals: number }> = {
  INR: { name: "Indian rupee", symbol: "₹", locale: "en-IN", decimals: 2 },
  USD: { name: "US dollar", symbol: "US$", locale: "en-US", decimals: 2 },
  EUR: { name: "Euro", symbol: "€", locale: "en-IE", decimals: 2 },
  IDR: { name: "Indonesian rupiah", symbol: "Rp", locale: "en-IN", decimals: 0 },
};

export const FOREIGN_CODES: ForeignCode[] = ["INR", "USD", "EUR"];

/** Convert between IDR and one foreign currency. Returns NaN-free numbers only (callers validate input). */
export function convert(amount: number, from: CurrencyCode, to: CurrencyCode): number {
  if (from === to) return amount;
  if (from === "IDR" && to !== "IDR") return amount / RATES[to];
  if (to === "IDR" && from !== "IDR") return amount * RATES[from];
  // foreign to foreign (not used by the UI, kept for completeness)
  return (amount * RATES[from as ForeignCode]) / RATES[to as ForeignCode];
}

/** "₹1,000", "Rp 1,95,000", "US$ 10.00". IDR has no decimals; others show up to 2. */
export function formatMoney(amount: number, code: CurrencyCode): string {
  const c = CURRENCIES[code];
  const nf = new Intl.NumberFormat(c.locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: c.decimals,
  });
  const body = nf.format(amount);
  return code === "IDR" || code === "USD" ? `${c.symbol} ${body}` : `${c.symbol}${body}`;
}

/** How a Bali price tag writes the same rupiah amount: dots as thousands separators (Rp 195.000). */
export function formatIdrAsOnTag(amount: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(amount))}`;
}

/** Parse what a traveller typed ("1,000", " 2500.50"). Returns null if it is not a usable number. */
export function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[,\s]/g, "");
  if (cleaned === "") return null;
  if (!/^\d*\.?\d*$/.test(cleaned) || cleaned === ".") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n <= 1e12 ? n : null;
}

export const QUICK_REFERENCE_INR = [100, 500, 1000] as const;

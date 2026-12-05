"use client";

import { useMemo, useState } from "react";
import { ArrowLeftRight, Banknote, CreditCard, Info, Landmark, ShieldAlert } from "lucide-react";
import { BackdropHeader } from "@/components/shared/backdrop";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTrip } from "@/lib/data/hooks";
import {
  CURRENCIES,
  FOREIGN_CODES,
  QUICK_REFERENCE_INR,
  RATES,
  RATES_AS_OF,
  convert,
  formatIdrAsOnTag,
  formatMoney,
  parseAmount,
  type ForeignCode,
} from "@/lib/mock/forex";
import { BALI_IMAGES } from "@/lib/mock/tripData";
import { cn } from "@/lib/utils";

const TIPS: { icon: React.ComponentType<{ className?: string }>; title: string; points: string[] }[] = [
  {
    icon: Banknote,
    title: "ATM withdrawal tips",
    points: [
      "Use ATMs inside a bank branch, mall or hotel lobby rather than a standalone one on the street.",
      "If the machine offers to charge you in rupees, decline and choose rupiah. The rate it quotes is usually worse.",
      "Per-withdrawal limits at Bali ATMs are often low, so check your card limit and overseas fees with your bank before you fly.",
      "Cover the card with your hand when you type your PIN, and take the receipt.",
    ],
  },
  {
    icon: Landmark,
    title: "Best places to exchange",
    points: [
      "Use a changer that displays an authorised money changer sign, in a busy street or inside a mall. Compare two boards before you commit.",
      "Count the notes at the counter before you walk away. Be wary of any changer whose rate looks far better than the others.",
      "Some changers prefer US dollars and take rupees at a weaker rate, or not at all. Ask first, or ask your Captain for a trusted spot near your hotel.",
      "Airport counters are fine for a small first amount, but the rate is usually the weakest.",
    ],
  },
  {
    icon: CreditCard,
    title: "Card vs cash",
    points: [
      "Cards work at hotels, larger restaurants, malls and many tour desks. Some small shops add a surcharge for cards.",
      "Carry cash for local warungs, markets, parking, temple donations and tips. Small notes (Rp 10,000 and Rp 20,000) are the most useful.",
      "Everything already on your day cards is paid to Holiday Tribe. If anyone asks for extra money for those, show the Already paid card.",
      "Keep your forex card and a backup card in different places.",
    ],
  },
];

export default function ForexPage() {
  const trip = useTrip();
  const [foreign, setForeign] = useState<ForeignCode>("INR");
  const [toIdr, setToIdr] = useState(true); // true: foreign -> IDR, false: IDR -> foreign
  const [raw, setRaw] = useState("1000");

  const from = toIdr ? foreign : "IDR";
  const to = toIdr ? "IDR" : foreign;
  const amount = parseAmount(raw);
  const result = useMemo(() => (amount === null ? null : convert(amount, from, to)), [amount, from, to]);
  const invalid = raw.trim() !== "" && amount === null;

  if (trip === null) return <div className="space-y-3 p-4"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;

  const updated = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(RATES_AS_OF));

  return (
    <div className="pb-8">
      <BackdropHeader
        image={BALI_IMAGES.day3_beach}
        title="Forex and money"
        subtitle={`${trip?.destination ?? "Bali, Indonesia"} · Indonesian rupiah (IDR)`}
        back="/"
        className="pb-14"
      />

      <div className="-mt-10 space-y-5 px-4">
        <div className="glass relative rounded-2xl p-4 shadow-lift">
          <div className="mb-3 flex gap-1.5" role="radiogroup" aria-label="Currency to convert">
            {FOREIGN_CODES.map((code) => (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={foreign === code}
                onClick={() => setForeign(code)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-bold transition",
                  foreign === code ? "bg-ink text-teal dark:bg-teal dark:text-ink" : "bg-black/5 text-zinc-700 hover:bg-black/10 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/20",
                )}
              >
                {code}
              </button>
            ))}
          </div>

          <label htmlFor="forex-amount" className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            You have ({from}) · {CURRENCIES[from].name}
          </label>
          <div className="mt-1 flex items-center gap-2 rounded-xl border border-input bg-card px-3 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/40">
            <span className="text-lg font-semibold text-muted-foreground" aria-hidden>{CURRENCIES[from].symbol}</span>
            <input
              id="forex-amount"
              inputMode="decimal"
              autoComplete="off"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder="0"
              aria-invalid={invalid}
              aria-describedby={invalid ? "forex-error" : undefined}
              className="tabular h-14 w-full min-w-0 bg-transparent font-heading text-2xl font-semibold text-foreground outline-none placeholder:text-muted-foreground/60"
            />
          </div>
          {invalid && (
            <p id="forex-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-300">
              Enter an amount using digits only, for example 2500 or 2,500.50.
            </p>
          )}

          <div className="my-2 flex justify-center">
            <button
              type="button"
              onClick={() => setToIdr((v) => !v)}
              aria-label={`Swap currencies: now converting ${to} to ${from}`}
              className="flex size-11 items-center justify-center rounded-full bg-teal text-ink shadow-glow transition hover:bg-teal-bright active:scale-90"
            >
              <ArrowLeftRight className={cn("size-5 rotate-90 transition-transform duration-300", !toIdr && "-rotate-90")} aria-hidden />
            </button>
          </div>

          <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">You get ({to}) · {CURRENCIES[to].name}</p>
          {/* The answer is the one thing the traveller came for, so it gets the teal highlight */}
          <div className="mt-1 rounded-xl bg-teal-wash px-4 py-3 ring-1 ring-inset ring-teal-ink/30" aria-live="polite">
            <p className="tabular break-words font-heading text-3xl font-semibold leading-tight">
              {result === null ? "–" : formatMoney(result, to)}
            </p>
            {result !== null && to === "IDR" && (
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">On a Bali price tag this is written {formatIdrAsOnTag(result)}.</p>
            )}
            {result === null && !invalid && <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">Type an amount above.</p>}
          </div>

          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-4 text-zinc-600 dark:text-zinc-300">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>
              1 {foreign} ≈ {formatMoney(RATES[foreign], "IDR")} · Static prototype rates, last set {updated} IST. Not live. Your bank, card or the changer&apos;s board decides the real rate and fees.
            </span>
          </p>
        </div>

        <section aria-labelledby="quick-ref">
          <h2 id="quick-ref" className="mb-2 font-heading text-lg font-semibold text-primary">Quick reference</h2>
          <div className="grid grid-cols-3 gap-2">
            {QUICK_REFERENCE_INR.map((inr) => (
              <Card key={inr} className="p-3 text-center">
                <p className="tabular text-sm font-bold text-primary">{formatMoney(inr, "INR")}</p>
                <p className="my-0.5 text-[11px] text-muted-foreground">equals</p>
                <p className="tabular text-sm font-semibold text-teal-ink">{formatMoney(convert(inr, "INR", "IDR"), "IDR")}</p>
              </Card>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(["USD", "EUR"] as const).map((code) => (
              <Card key={code} className="flex items-center justify-between p-3">
                <span className="text-sm font-semibold text-primary">1 {code}</span>
                <span className="tabular text-sm font-semibold text-teal-ink">≈ {formatMoney(RATES[code], "IDR")}</span>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="money-tips" className="space-y-3">
          <h2 id="money-tips" className="font-heading text-lg font-semibold text-primary">Money tips for Bali</h2>
          {TIPS.map((t) => (
            <Card key={t.title} className="p-4">
              <p className="mb-2 flex items-center gap-2 font-heading text-base font-semibold text-primary">
                <span className="flex size-8 items-center justify-center rounded-xl bg-secondary text-teal-ink"><t.icon className="size-4" aria-hidden /></span>
                {t.title}
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-sm leading-5 text-foreground/85">
                {t.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </Card>
          ))}
          <p className="flex items-start gap-2 rounded-2xl border border-gold/60 bg-gold-50 p-3 text-xs leading-5 text-foreground/85">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-gold-700" aria-hidden />
            Prices in Bali are written with dots: Rp 195.000 means one hundred and ninety-five thousand rupiah, not 195. If a price confuses you, ask your Captain on the Avni tab before you pay.
          </p>
        </section>
      </div>
    </div>
  );
}

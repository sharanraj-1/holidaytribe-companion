"use client";

import { useState } from "react";
import { Cake, Check, Flower2, Gem, Heart, PartyPopper, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { BackdropHeader } from "@/components/shared/backdrop";
import { Avatar, EmptyState, ErrorNote } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { cancelRequest, saveRequest } from "@/lib/data/requestActions";
import { useCaptain, useDayCards, useRequests, useTripClock } from "@/lib/data/hooks";
import { BALI_IMAGES } from "@/lib/mock/tripData";
import { formatDay } from "@/lib/time/dates";
import { cn, errorMessage, uuid } from "@/lib/utils";

const OCCASIONS = [
  { id: "birthday", label: "Birthday celebration", hint: "Cake, decor and a private moment", icon: Cake },
  { id: "anniversary", label: "Wedding anniversary", hint: "Flowers, a toast and a keepsake", icon: Heart },
  { id: "proposal", label: "Proposal setup", hint: "A hidden photographer and the perfect spot", icon: Gem },
  { id: "dinner", label: "Romantic dinner", hint: "Candlelit table with a view", icon: Flower2 },
  { id: "other", label: "Any special occasion", hint: "Tell us what you have in mind", icon: PartyPopper },
] as const;
type OccasionId = (typeof OCCASIONS)[number]["id"];

const BUDGETS = ["₹2,000 to ₹5,000", "₹5,000 to ₹15,000", "₹15,000 and above"] as const;

const fieldClass =
  "h-12 w-full rounded-xl border border-input bg-card px-3 text-base shadow-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-0";

export default function SurprisePage() {
  const requests = useRequests();
  const captain = useCaptain();
  const [occasion, setOccasion] = useState<OccasionId | null>(null);

  if (!requests || !captain) return <div className="space-y-3 p-4"><Skeleton className="h-32" /><Skeleton className="h-64" /></div>;
  const mine = requests.filter((r) => r.type === "surprise" && r.status === "saved_on_device");
  const first = captain.captain?.full_name.split(" ")[0] ?? "Your Captain";

  return (
    <div className="pb-8">
      <BackdropHeader image={BALI_IMAGES.day6_sunset} title="Plan a surprise" subtitle={`Tell Captain ${first} the occasion. We do the rest.`} back="/" />

      <div className="mt-4 space-y-5 px-4">
        <p className="text-sm leading-6 text-muted-foreground">
          Planning something special? Pick an occasion and we will arrange it for a day of your trip. You see a preview 48 hours before.
        </p>

        <ul className="grid grid-cols-2 gap-3">
          {OCCASIONS.map((o, i) => (
            <li key={o.id} className={cn(i === OCCASIONS.length - 1 && "col-span-2")}>
              <button
                type="button"
                onClick={() => setOccasion(o.id)}
                className="group h-full w-full rounded-2xl border border-border/70 bg-card p-4 text-left shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-teal-ink/40 hover:shadow-lift active:scale-[0.98] dark:shadow-none"
              >
                {/* Occasion icons are teal (information); the submit button inside the sheet is lime (action) */}
                <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-bright to-teal text-ink transition group-hover:scale-105">
                  <o.icon className="size-5" aria-hidden />
                </span>
                <p className="mt-3 font-heading text-[15px] font-semibold leading-snug text-primary">{o.label}</p>
                <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{o.hint}</p>
              </button>
            </li>
          ))}
        </ul>

        <section aria-labelledby="my-surprises">
          <h2 id="my-surprises" className="mb-2 font-heading text-lg font-semibold text-primary">Your surprise requests</h2>
          {mine.length === 0 ? (
            <EmptyState icon={Sparkles} title="Nothing planned yet" body="Choose an occasion above and it will show up here." />
          ) : (
            <ul className="space-y-2">
              {mine.map((r) => (
                <li key={r.id}>
                  <Card className="flex items-start gap-3 p-3.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal-wash text-teal-ink"><Sparkles className="size-4" aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-primary">{r.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.day_number ? `Day ${r.day_number} · ` : ""}For {String(r.details.for_name ?? "")} · {String(r.details.budget ?? "")}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold text-teal-ink">Saved on this phone. Captain {first} has not been notified in this prototype.</p>
                    </div>
                    <button
                      onClick={() => void cancelRequest(r.id).then(() => toast.success("Request cancelled.")).catch((e) => toast.error(`Could not cancel: ${errorMessage(e)}`))}
                      className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary"
                      aria-label={`Cancel ${r.title}`}
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <SurpriseSheet occasion={occasion} onClose={() => setOccasion(null)} captainName={captain.captain?.full_name ?? "Aastha Mehra"} />
    </div>
  );
}

function SurpriseSheet({ occasion, onClose, captainName }: { occasion: OccasionId | null; onClose: () => void; captainName: string }) {
  return (
    <Sheet open={Boolean(occasion)} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="max-h-[94dvh]">
        {occasion && <SurpriseForm key={occasion} initial={occasion} onClose={onClose} captainName={captainName} />}
      </SheetContent>
    </Sheet>
  );
}

function SurpriseForm({ initial, onClose, captainName }: { initial: OccasionId; onClose: () => void; captainName: string }) {
  const cards = useDayCards();
  const clock = useTripClock();
  const [type, setType] = useState<OccasionId>(initial);
  const [day, setDay] = useState("");
  const [forName, setForName] = useState("");
  const [budget, setBudget] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Partial<Record<"day" | "forName" | "budget", string>>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const first = captainName.split(" ")[0];

  // Days still ahead of the traveller (all of them before the trip)
  const days = (cards ?? []).filter((c) => !clock || clock.phase === "before" || c.date >= clock.localYmd);
  const label = OCCASIONS.find((o) => o.id === type)!.label;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    const next: typeof errors = {};
    if (!day) next.day = "Choose the day of your trip.";
    if (!forName.trim()) next.forName = "Tell us who the surprise is for.";
    if (!budget) next.budget = "Pick a budget range.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const card = days.find((c) => String(c.day_number) === day);
    setBusy(true);
    try {
      await saveRequest({
        type: "surprise",
        ref: `surprise-${uuid().slice(0, 8)}`,
        title: label,
        day_number: Number(day),
        details: { occasion: type, date: card?.date ?? null, for_name: forName.trim(), budget, notes: notes.trim() || null },
      });
      setDone(true);
    } catch (err) {
      setSaveError(`Could not save your request: ${errorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="pt-2 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-teal text-ink shadow-glow"><Check className="size-7" aria-hidden /></span>
        <SheetTitle className="mt-3">Request saved for Captain {first}</SheetTitle>
        <SheetDescription className="mx-auto mt-1 max-w-xs">
          {first} will reach out within 24 hours with ideas. You will get a preview 48 hours before.
        </SheetDescription>
        <div className="mx-auto mt-4 flex max-w-xs items-center gap-3 rounded-2xl border border-gold/60 bg-gold-50 p-3 text-left">
          <Avatar name={captainName} size={40} tone="gold" />
          <p className="text-xs leading-5">{label} for {forName.trim()}, Day {day}. Our team will plan something magical.</p>
        </div>
        <p className="mt-3 text-[11px] leading-4 text-muted-foreground">Prototype: saved on this phone only. No Captain is notified yet and nothing is booked or charged.</p>
        <Button className="mt-4 w-full" onClick={onClose}>Done</Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="pr-10">
        <SheetTitle>{label}</SheetTitle>
        <SheetDescription>Our team will plan something magical. You&apos;ll get a preview 48 hours before.</SheetDescription>
      </div>

      <div>
        <label htmlFor="s-type" className="mb-1.5 block text-sm font-semibold text-primary">Occasion</label>
        <select id="s-type" value={type} onChange={(e) => setType(e.target.value as OccasionId)} className={fieldClass}>
          {OCCASIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </div>

      <div>
        <label htmlFor="s-day" className="mb-1.5 block text-sm font-semibold text-primary">Date during the trip</label>
        <select id="s-day" value={day} onChange={(e) => setDay(e.target.value)} aria-invalid={Boolean(errors.day)} aria-describedby={errors.day ? "s-day-err" : undefined} className={fieldClass}>
          <option value="">Choose a day</option>
          {days.map((c) => <option key={c.id} value={c.day_number}>Day {c.day_number}: {formatDay(c.date)}</option>)}
        </select>
        {errors.day && <p id="s-day-err" role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">{errors.day}</p>}
        {cards && days.length === 0 && <p className="mt-1 text-xs text-muted-foreground">Your trip is over, so there are no days left to plan.</p>}
      </div>

      <div>
        <label htmlFor="s-name" className="mb-1.5 block text-sm font-semibold text-primary">Who is it for?</label>
        <Input id="s-name" value={forName} onChange={(e) => setForName(e.target.value)} maxLength={60} placeholder="Name" aria-invalid={Boolean(errors.forName)} aria-describedby={errors.forName ? "s-name-err" : undefined} />
        {errors.forName && <p id="s-name-err" role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">{errors.forName}</p>}
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-primary">Budget range</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-describedby={errors.budget ? "s-budget-err" : undefined}>
          {BUDGETS.map((b) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={budget === b}
              onClick={() => setBudget(b)}
              className={cn("rounded-full border px-3.5 py-2 text-sm font-medium transition", budget === b ? "border-teal-ink bg-teal-wash text-teal-ink" : "border-border bg-card text-primary hover:border-teal-ink/40")}
            >
              {b}
            </button>
          ))}
        </div>
        {errors.budget && <p id="s-budget-err" role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">{errors.budget}</p>}
      </fieldset>

      <div>
        <label htmlFor="s-notes" className="mb-1.5 block text-sm font-semibold text-primary">Special requests <span className="font-normal text-muted-foreground">(optional)</span></label>
        <Textarea id="s-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Favourite flowers, food allergies, a song, who should be surprised..." />
      </div>

      {saveError && <ErrorNote message={saveError} />}
      <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy}>
        <Sparkles /> Send to my Captain
      </Button>
    </form>
  );
}

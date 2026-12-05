"use client";

import Link from "next/link";
import { useState } from "react";
import { BadgeCheck, CloudOff, Gift, Lock, Star } from "lucide-react";
import { toast } from "sonner";
import { Avatar, EmptyState, ErrorNote, PageHeader } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { submitReview } from "@/lib/data/actions";
import { useCaptain, useHasOpenSevereCase, useReviews, useTrip, useTripClock } from "@/lib/data/hooks";
import { cn, errorMessage } from "@/lib/utils";

const LABELS = ["", "Not good", "Could be better", "Good", "Very good", "Exceptional"];

/** Thank your Captain (PRD US-D1): hidden while a Sev-1/2 case is open, verified-traveller badge on submit. */
export default function ReviewPage() {
  const trip = useTrip();
  const people = useCaptain();
  const clock = useTripClock();
  const reviews = useReviews();
  const hasOpenSevere = useHasOpenSevereCase();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ synced: boolean } | null>(null);

  if (!trip || !people || !clock || !reviews) return <div className="space-y-3 p-4"><Skeleton className="h-40" /><Skeleton className="h-48" /></div>;
  const captain = people.captain;
  const month = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(trip.start_date));
  const badge = `Verified: travelled with Holiday Tribe, ${trip.destination.split(",")[0]}, ${month}`;
  const existing = reviews[0];

  if (clock.phase === "before") {
    return (
      <div className="pb-6">
        <PageHeader title="Thank your Captain" back="/more" />
        <div className="px-4"><EmptyState icon={Lock} title="Only after you have travelled" body="Reviews carry a verified-traveller badge, so only travellers who have completed at least one day can write one. Use the Demo clock on Trip home to jump ahead." action={<Button asChild variant="gold"><Link href="/demo">Open demo panel</Link></Button>} /></div>
      </div>
    );
  }

  if (hasOpenSevere && !existing) {
    return (
      <div className="pb-6">
        <PageHeader title="Thank your Captain" back="/more" />
        <div className="px-4"><EmptyState icon={Lock} title="Let's fix your open issue first" body="We never ask for a review while a Severity 1 or 2 issue is still open. Your Captain will come back to this once it is resolved." action={<Button asChild><Link href="/help">See open cases</Link></Button>} /></div>
      </div>
    );
  }

  if (existing || result) {
    const synced = result?.synced ?? existing?.synced ?? false;
    return (
      <div className="pb-6">
        <PageHeader title="Thank you" back="/more" />
        <div className="space-y-4 px-4">
          <Card className="p-6 text-center">
            <Avatar name={captain?.full_name ?? "Captain"} size={64} tone="gold" className="mx-auto" />
            <p className="mt-3 font-heading text-xl font-semibold text-primary">{synced ? `${captain?.full_name.split(" ")[0]} will read this today` : "Saved on your phone"}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {synced ? "Your words help the next family choose." : "It has not been sent yet. It will go out automatically when you are back online."}
            </p>
            {!synced && <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"><CloudOff className="size-3.5" aria-hidden /> Queued</p>}
            <p className="mx-auto mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"><BadgeCheck className="size-4" aria-hidden />{badge}</p>
          </Card>
          <Button asChild size="lg" variant="gold" className="w-full"><Link href="/share"><Gift /> Share with friends and give them a discount</Link></Button>
        </div>
      </div>
    );
  }

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await submitReview(rating, body);
      setResult(r);
      if (!r.synced) toast.warning("Saved on your phone. It will send when you are back online.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Thank your Captain" subtitle="Your words help the next family choose." back="/more" />
      <div className="space-y-5 px-4">
        <Card className="flex items-center gap-4 p-4">
          <Avatar name={captain?.full_name ?? "Captain"} size={64} tone="gold" />
          <div>
            <p className="font-heading text-xl font-semibold text-primary">{captain?.full_name}</p>
            <p className="text-sm text-muted-foreground">Your Trip Captain for {trip.title}</p>
          </div>
        </Card>

        <div>
          <p className="mb-2 text-sm font-semibold text-primary" id="rating-label">How was your trip with {captain?.full_name.split(" ")[0]}?</p>
          <div className="flex justify-between gap-1" role="radiogroup" aria-labelledby="rating-label">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)} className="flex-1 rounded-2xl py-2 transition active:scale-90">
                <Star className={cn("mx-auto size-10 transition", n <= rating ? "fill-gold text-gold" : "text-muted-foreground/40")} aria-hidden />
              </button>
            ))}
          </div>
          <p className="mt-1 h-5 text-center text-sm font-semibold text-gold-700">{LABELS[rating]}</p>
        </div>

        <div>
          <label htmlFor="review-body" className="mb-1.5 block text-sm font-semibold text-primary">Say thank you (optional)</label>
          <Textarea id="review-body" value={body} onChange={(e) => setBody(e.target.value)} placeholder={`What did ${captain?.full_name.split(" ")[0]} do that you want others to know?`} maxLength={600} />
        </div>

        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200"><BadgeCheck className="size-4 shrink-0" aria-hidden /> Your review will carry the badge: {badge}</p>
        {error && <ErrorNote message={error} />}
        <Button size="lg" className="w-full" onClick={send} loading={busy} disabled={rating === 0}>Send thank-you</Button>
      </div>
    </div>
  );
}

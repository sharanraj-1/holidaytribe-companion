"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Check, CloudOff, MessageSquareHeart, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorNote, PageHeader } from "@/components/shared/common";
import { SlaTimer } from "@/components/support/sla-timer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { submitFeedback, type FeedbackOutcome } from "@/lib/data/actions";
import { useCase, useDayCards, useFeedbackList, useTrip, useTripClock } from "@/lib/data/hooks";
import { completedServices, pendingFeedback, SERVICE_TAGS, type RateableService } from "@/lib/logic/trip";
import { formatDay, formatHm } from "@/lib/time/dates";
import { cn, errorMessage } from "@/lib/utils";
import type { DayCard, DayItem, Feedback } from "@/lib/types";

export default function FeedbackPage() {
  return (
    <Suspense fallback={<div className="p-4"><Skeleton className="h-64" /></div>}>
      <FeedbackView />
    </Suspense>
  );
}

function FeedbackView() {
  const params = useSearchParams();
  const itemId = params.get("item");
  const preRate = params.get("rate") === "down" ? "down" : params.get("rate") === "up" ? "up" : null;
  const cards = useDayCards();
  const feedback = useFeedbackList();
  const clock = useTripClock();
  const trip = useTrip();

  if (!cards || !feedback || !clock || !trip) return <div className="space-y-3 p-4"><Skeleton className="h-24" /><Skeleton className="h-48" /></div>;

  const services = completedServices(cards, trip, clock.now);
  const pending = pendingFeedback(services, feedback, 20);

  if (itemId) {
    const found = findItem(cards, itemId);
    if (!found) {
      return (
        <div className="p-4">
          <PageHeader title="Service not found" back="/feedback" />
          <EmptyState icon={MessageSquareHeart} title="We could not find that service" body="It may have changed after a booking edit." action={<Button asChild><Link href="/feedback">Back to feedback</Link></Button>} />
        </div>
      );
    }
    const already = feedback.find((f) => f.item_id === itemId);
    const ended = services.some((s) => s.item.id === itemId);
    return <FeedbackForm item={found.item} day={found.day} already={already} ended={ended} preRate={preRate} nextPending={pending.find((p) => p.item.id !== itemId)} />;
  }

  return (
    <div className="pb-6">
      <PageHeader title="Rate your services" subtitle="One tap tells us what worked. Problems get fixed the same day." back="/more" />
      <div className="space-y-5 px-4">
        <section>
          <h2 className="mb-2 font-heading text-lg font-semibold text-primary">Waiting for your rating</h2>
          {pending.length === 0 ? (
            <EmptyState
              icon={MessageSquareHeart}
              title="Nothing to rate right now"
              body={clock.phase === "before" ? "Services appear here as soon as they end. Your trip has not started yet. Use the Demo clock on Trip home to jump to a day on the trip." : "You are all caught up. New services appear here when they end."}
              action={clock.phase === "before" ? <Button asChild variant="gold"><Link href="/demo">Open demo panel</Link></Button> : undefined}
            />
          ) : (
            <ul className="space-y-2">
              {pending.map((s) => (
                <li key={s.item.id}><ServiceRow s={s} /></li>
              ))}
            </ul>
          )}
        </section>

        {feedback.length > 0 && (
          <section>
            <h2 className="mb-2 font-heading text-lg font-semibold text-primary">Already rated</h2>
            <ul className="space-y-2">
              {feedback.map((f) => (
                <li key={f.id}><RatedRow f={f} /></li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function findItem(cards: DayCard[], itemId: string): { item: DayItem; day: DayCard } | null {
  for (const day of cards) {
    const item = day.items.find((i) => i.id === itemId);
    if (item) return { item, day };
  }
  return null;
}

function ServiceRow({ s }: { s: RateableService }) {
  return (
    <Link href={`/feedback?item=${s.item.id}`} className="block">
      <Card className="flex items-center gap-3 p-3.5 transition active:scale-[0.99]">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-primary">{s.item.title}</p>
          <p className="text-xs text-muted-foreground">Day {s.day.day_number} · {formatDay(s.day.date, { day: "numeric", month: "short" })} · {formatHm(s.item.time)}</p>
        </div>
        <span className="flex items-center gap-1 text-xs font-semibold text-teal-ink">Rate <ArrowRight className="size-3.5" aria-hidden /></span>
      </Card>
    </Link>
  );
}

function RatedRow({ f }: { f: Feedback }) {
  return (
    <Card className="flex items-center gap-3 p-3.5">
      {f.rating === "up" ? <ThumbsUp className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden /> : <ThumbsDown className="size-5 shrink-0 text-sev-1" aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-primary">{f.item_title}</p>
        <p className="truncate text-xs text-muted-foreground">{f.tags.join(", ") || "No tags"}</p>
      </div>
      {!f.synced && <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300"><CloudOff className="size-3" aria-hidden /> Queued</span>}
      {f.triggered_case_id && <Link href={`/case?id=${f.triggered_case_id}`} className="text-xs font-semibold text-teal-ink">Case</Link>}
    </Card>
  );
}

// ================================================================ the form
function FeedbackForm({
  item,
  day,
  already,
  ended,
  preRate,
  nextPending,
}: {
  item: DayItem;
  day: DayCard;
  already?: Feedback;
  ended: boolean;
  preRate: "up" | "down" | null;
  nextPending?: RateableService;
}) {
  const [rating, setRating] = useState<"up" | "down" | null>(preRate);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<FeedbackOutcome | null>(null);
  const [sent, setSent] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    setTags([]);
  }, [rating]);

  const serviceType = item.type === "hotel" ? "hotel_night" : item.type;

  const submit = async () => {
    if (!rating) return;
    setBusy(true);
    setError(null);
    try {
      const out = await submitFeedback({
        itemId: item.id,
        itemTitle: item.title,
        dayNumber: day.day_number,
        serviceType,
        inclusionId: item.inclusion_id,
        rating,
        tags,
        comment,
      });
      setOutcome(out);
      setSent(rating);
      if (!out.synced) toast.warning("Saved on your phone. It will send when you are back online.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (already && !outcome) {
    return (
      <div className="pb-6">
        <PageHeader title="Already rated" back="/feedback" />
        <div className="px-4">
          <Card className="p-5 text-center">
            {already.rating === "up" ? <ThumbsUp className="mx-auto size-10 text-emerald-600 dark:text-emerald-400" aria-hidden /> : <ThumbsDown className="mx-auto size-10 text-sev-1" aria-hidden />}
            <p className="mt-2 font-heading text-xl font-semibold text-primary">You rated "{item.title}"</p>
            <p className="text-sm text-muted-foreground">Thanks. Each service can be rated once.</p>
            {already.triggered_case_id && <Button asChild className="mt-4" variant="default"><Link href={`/case?id=${already.triggered_case_id}`}>See the case</Link></Button>}
            <Button asChild className="mt-2" variant="ghost"><Link href="/feedback">Back to all services</Link></Button>
          </Card>
        </div>
      </div>
    );
  }

  if (outcome && sent) return <ThankYou outcome={outcome} rating={sent} title={item.title} nextPending={nextPending} />;

  return (
    <div className="pb-6">
      <PageHeader title="How was it?" subtitle={`Day ${day.day_number} · ${formatHm(item.time)}`} back="/feedback" />
      <div className="space-y-5 px-4">
        <Card className="p-4">
          <p className="font-heading text-xl font-semibold leading-snug text-primary">{item.title}</p>
          {item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}
        </Card>

        {!ended && (
          <p className="rounded-xl bg-amber-50 dark:bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-100">This service has not ended yet by the trip clock. You can still rate it.</p>
        )}

        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Rating">
          <button
            role="radio"
            aria-checked={rating === "up"}
            aria-label="Thumbs up"
            onClick={() => setRating("up")}
            className={cn("flex h-32 flex-col items-center justify-center gap-2 rounded-3xl border-2 transition active:scale-[0.97]", rating === "up" ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10" : "border-border bg-card")}
          >
            <ThumbsUp className={cn("size-10", rating === "up" ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")} aria-hidden />
            <span className="font-semibold text-primary">It was good</span>
          </button>
          <button
            role="radio"
            aria-checked={rating === "down"}
            aria-label="Thumbs down"
            onClick={() => setRating("down")}
            className={cn("flex h-32 flex-col items-center justify-center gap-2 rounded-3xl border-2 transition active:scale-[0.97]", rating === "down" ? "border-sev-1 bg-red-50 dark:bg-red-500/10" : "border-border bg-card")}
          >
            <ThumbsDown className={cn("size-10", rating === "down" ? "text-sev-1" : "text-muted-foreground")} aria-hidden />
            <span className="font-semibold text-primary">Not good</span>
          </button>
        </div>

        {rating && (
          <div className="animate-slide-up space-y-4">
            <div>
              <p className="mb-2 text-sm font-semibold text-primary">What stood out? (optional)</p>
              <div className="flex flex-wrap gap-2">
                {SERVICE_TAGS[rating].map((t) => {
                  const on = tags.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setTags((cur) => (on ? cur.filter((x) => x !== t) : [...cur, t]))}
                      className={cn("rounded-full border px-3.5 py-2 text-sm font-medium transition", on ? "border-teal-ink bg-teal-wash text-teal-ink" : "border-border bg-card text-primary")}
                    >
                      {on && <Check className="mr-1 inline size-3.5" aria-hidden />}
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label htmlFor="fb-comment" className="mb-1.5 block text-sm font-semibold text-primary">Tell us more (optional)</label>
              <Textarea id="fb-comment" value={comment} onChange={(e) => setComment(e.target.value)} placeholder={rating === "down" ? "What went wrong? Your Captain will read this before calling you." : "What made it good?"} maxLength={500} />
            </div>
            {rating === "down" && (
              <p className="rounded-xl bg-orange-50 dark:bg-orange-500/10 p-3 text-sm text-orange-900 dark:text-orange-100">A thumbs-down opens a Severity 2 case. Captain Aastha will call you within 2 hours.</p>
            )}
            {error && <ErrorNote message={error} />}
            <Button size="lg" className="w-full" onClick={submit} loading={busy}>Send feedback</Button>
          </div>
        )}
      </div>
    </div>
  );
}

function ThankYou({ outcome, rating, title, nextPending }: { outcome: FeedbackOutcome; rating: "up" | "down"; title: string; nextPending?: RateableService }) {
  const c = useCase(outcome.caseId ?? null);
  return (
    <div className="px-4 pb-6 pt-8">
      <Card className="p-6 text-center">
        <span className={cn("mx-auto flex size-16 items-center justify-center rounded-full", rating === "up" ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-orange-100 dark:bg-orange-500/15 text-sev-2")}>
          {rating === "up" ? <ThumbsUp className="size-8" aria-hidden /> : <ThumbsDown className="size-8" aria-hidden />}
        </span>
        <h1 className="mt-4 font-heading text-2xl font-semibold text-primary">{outcome.synced ? "Thank you" : "Saved on your phone"}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {!outcome.synced
            ? `Your ${rating === "up" ? "thumbs-up" : "thumbs-down"} for "${title}" is saved and has NOT reached us yet. It will send automatically when you reconnect${rating === "down" ? ", and a Severity 2 case will open then" : ""}.`
            : rating === "up"
              ? `Your thumbs-up for "${title}" is recorded. It helps the next family pick well, and the supplier hears it.`
              : `We're on it. Your thumbs-down opened a Severity 2 case and Captain Aastha will call you within 2 hours.`}
        </p>
        {outcome.error && !outcome.synced && outcome.caseId === undefined && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{outcome.error}</p>}
      </Card>

      {rating === "down" && outcome.caseId && outcome.synced && c && <SlaTimer c={c} className="mt-4" />}

      <div className="mt-4 grid gap-2">
        {outcome.caseId && (
          <Button asChild variant="default" size="lg"><Link href={`/case?id=${outcome.caseId}`}>{outcome.synced ? "Track the recovery" : "See case status"} <ArrowRight /></Link></Button>
        )}
        {nextPending ? (
          <Button asChild variant="soft" size="lg"><Link href={`/feedback?item=${nextPending.item.id}`}>Rate: {nextPending.item.title}</Link></Button>
        ) : (
          <Button asChild variant="soft" size="lg"><Link href="/">Back to my trip</Link></Button>
        )}
      </div>
    </div>
  );
}

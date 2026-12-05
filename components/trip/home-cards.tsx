"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BedDouble,
  BellRing,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  CloudDownload,
  CloudOff,
  Contact,
  FlaskConical,
  Lock,
  PencilLine,
  Plane,
  ShieldCheck,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Ticket,
  Utensils,
  Car,
  Sparkles,
  Footprints,
  Banknote,
  Camera,
  Compass,
  Gift,
  MapPin,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ImageBackdrop } from "@/components/shared/backdrop";
import { Avatar } from "@/components/shared/common";
import { SeverityBadge } from "@/components/support/severity-badge";
import { SlaTimer } from "@/components/support/sla-timer";
import {
  useCases,
  useDayCards,
  useCaptain,
  useEveningBrief,
  useFeedbackList,
  useHasOpenSevereCase,
  useReadiness,
  useReviews,
  useTrip,
  useTripClock,
  useVoucherFileIds,
  useVouchers,
} from "@/lib/data/hooks";
import { dayImageUrl } from "@/lib/mock/tripData";
import { completedServices, computeReadiness, pendingFeedback, type Tone } from "@/lib/logic/trip";
import { downloadTripPack, type PackProgress } from "@/lib/offline/tripPack";
import { PHASE_INFO, type DemoPhase } from "@/lib/time/demoClock";
import { formatDay, formatDateTime } from "@/lib/time/dates";
import { useDemo, useIsOnline } from "@/lib/state/stores";
import { cn, errorMessage } from "@/lib/utils";
import type { DayCard, DayItemType } from "@/lib/types";

export const ITEM_ICON: Record<DayItemType, React.ComponentType<{ className?: string }>> = {
  flight: Plane,
  transfer: Car,
  activity: Footprints,
  meal: Utensils,
  hotel: BedDouble,
  free: Sparkles,
};

const TONE_DOT: Record<Tone, string> = { green: "bg-emerald-500", amber: "bg-amber-400", red: "bg-sev-1" };
const TONE_TEXT: Record<Tone, string> = { green: "Confirmed", amber: "In progress", red: "Needs attention" };

// ---------------------------------------------------------------- demo clock switcher
export function DemoClockBar() {
  const phase = useDemo((s) => s.phase);
  const setPhase = useDemo((s) => s.setPhase);
  return (
    <div className="flex items-center gap-2 border-b border-white/10 bg-ink px-4 py-2 text-white">
      <FlaskConical className="size-3.5 shrink-0 text-lime" aria-hidden />
      <p className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-lime">Demo clock</p>
      <div className="flex flex-1 gap-1" role="group" aria-label="Demo clock phase">
        {(Object.keys(PHASE_INFO) as DemoPhase[]).map((p) => (
          <button
            key={p}
            onClick={() => setPhase(p)}
            aria-pressed={phase === p}
            className={cn(
              "flex-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition",
              phase === p ? "bg-lime text-ink" : "bg-white/10 text-white/75 hover:bg-white/20",
            )}
          >
            {PHASE_INFO[p].short}
          </button>
        ))}
      </div>
      <Link href="/demo" className="shrink-0 text-[11px] font-semibold text-lime underline-offset-2 hover:underline">
        Panel
      </Link>
    </div>
  );
}

// ---------------------------------------------------------------- readiness
export function ReadinessCard() {
  const items = useReadiness();
  if (!items) return null;
  const r = computeReadiness(items);
  return (
    <Link href="/checklist" className="block">
      <Card interactive className="overflow-hidden p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-heading text-lg font-semibold text-primary">Trip readiness</h2>
          <span className="tabular font-heading text-2xl font-semibold text-primary">{r.percent}%</span>
        </div>
        <Progress value={r.percent} className="mt-2 bg-muted" label="Trip readiness" />
        <ul className="mt-3 grid grid-cols-3 gap-x-2 gap-y-2">
          {r.categories.map((c) => (
            <li key={c.id} className="flex items-center gap-1.5 text-xs text-primary">
              <span className={cn("size-2.5 shrink-0 rounded-full", TONE_DOT[c.tone])} aria-hidden />
              <span className="truncate">{c.label}</span>
              <span className="sr-only">{TONE_TEXT[c.tone]}</span>
            </li>
          ))}
        </ul>
        {r.percent < 100 && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
            <CircleAlert className="size-3.5" aria-hidden /> One item is still in progress. Captain Aastha is on it.
          </p>
        )}
      </Card>
    </Link>
  );
}

// ---------------------------------------------------------------- offline trip pack
export function TripPackCard() {
  const trip = useTrip();
  const vouchers = useVouchers();
  const fileIds = useVoucherFileIds();
  const online = useIsOnline();
  const [progress, setProgress] = useState<PackProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!trip) return null;

  const readyCount = vouchers?.filter((v) => v.status === "ready").length ?? 0;
  const saved = fileIds?.size ?? 0;

  const download = async () => {
    setError(null);
    setProgress({ step: "Starting", done: 0, total: 1 });
    try {
      await downloadTripPack(setProgress);
      toast.success("Trip pack ready. Your day cards and vouchers now work offline.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setProgress(null);
    }
  };

  if (trip.trip_pack_ready) {
    // "You are covered offline" is a reassurance moment, so it gets calm teal rather than a generic success green
    return (
      <Card className="flex items-start gap-3 border-teal-ink/30 bg-teal-wash p-4">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-teal-ink" aria-hidden />
        <div className="flex-1">
          <p className="font-semibold text-primary">Offline trip pack ready</p>
          <p className="text-xs leading-5 text-foreground/80">
            {saved} voucher document{saved === 1 ? "" : "s"}, all day cards, emergency numbers and addresses are saved on this phone
            {trip.trip_pack_ready_at ? ` (${formatDateTime(trip.trip_pack_ready_at)})` : ""}.
          </p>
          <button onClick={download} disabled={!online || Boolean(progress)} className="mt-1 text-xs font-semibold text-teal-ink underline-offset-2 hover:underline disabled:opacity-50">
            {progress ? `${progress.step} ${progress.done}/${progress.total}` : "Refresh pack"}
          </button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-teal-wash text-teal-ink">
          {online ? <CloudDownload className="size-5" aria-hidden /> : <CloudOff className="size-5" aria-hidden />}
        </span>
        <div className="flex-1">
          <p className="font-semibold text-primary">Download your offline trip pack</p>
          <p className="text-xs leading-5 text-muted-foreground">
            {readyCount} vouchers, day cards, hotel addresses and emergency numbers, usable with no signal. It also downloads automatically 24 hours before you fly.
          </p>
        </div>
      </div>
      {progress && (
        <div className="mt-3">
          <Progress value={(progress.done / Math.max(progress.total, 1)) * 100} className="bg-muted" label="Download progress" />
          <p className="mt-1 text-xs text-muted-foreground">
            {progress.step} {progress.done}/{progress.total}
          </p>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">{error}</p>}
      <Button className="mt-3 w-full" variant="default" size="sm" onClick={download} disabled={!online} loading={Boolean(progress)}>
        {online ? "Download now" : "Connect to download"}
      </Button>
    </Card>
  );
}

// ---------------------------------------------------------------- day cards strip
export function DayTile({ card, today, className }: { card: DayCard; today: boolean; className?: string }) {
  const meals = card.items.filter((i) => i.type === "meal" && i.included).length;
  const moves = card.items.filter((i) => i.driver_name).length;
  return (
    <Link
      href={`/day/${card.day_number}`}
      className={cn(
        "group relative block h-[196px] w-[210px] shrink-0 snap-start overflow-hidden rounded-2xl text-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift active:scale-[0.98]",
        today && "ring-2 ring-lime ring-offset-2 ring-offset-background",
        className,
      )}
    >
      <ImageBackdrop
        src={dayImageUrl(card)}
        sizes="210px"
        className="[&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105"
        overlayClassName="bg-gradient-to-b from-black/35 via-black/10 to-black/80"
      />
      <div className="relative flex h-full flex-col justify-between p-3.5">
        <div className="flex items-center justify-between">
          <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-bold", today ? "bg-lime text-ink" : "glass-chip")}>
            {today ? "TODAY" : `DAY ${card.day_number}`}
          </span>
          <span className="glass-chip rounded-full px-2 py-0.5 text-[11px] font-medium">{formatDay(card.date, { day: "numeric", month: "short" })}</span>
        </div>
        <div>
          <p className="line-clamp-2 font-heading text-base font-semibold leading-snug drop-shadow-sm">{card.title}</p>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-white/85">
            <span className="flex items-center gap-1"><Utensils className="size-3.5 text-teal" aria-hidden />{meals} meal{meals === 1 ? "" : "s"}</span>
            <span className="flex items-center gap-1"><Car className="size-3.5 text-teal" aria-hidden />{moves} pickup{moves === 1 ? "" : "s"}</span>
          </div>
          <p className="mt-1 truncate text-[11px] text-white/75">{card.weather.condition}, {card.weather.high_c}°C</p>
        </div>
      </div>
    </Link>
  );
}

export function DayCardsStrip() {
  const cards = useDayCards();
  const clock = useTripClock();
  if (!cards || !clock) return null;
  return (
    <div className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
      {cards.map((c) => (
        <DayTile key={c.id} card={c} today={clock.currentDay === c.day_number} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- feedback prompt
export function FeedbackPromptCard() {
  const cards = useDayCards();
  const feedback = useFeedbackList();
  const clock = useTripClock();
  const trip = useTrip();
  if (!cards || !feedback || !clock || !trip) return null;
  const pending = pendingFeedback(completedServices(cards, trip, clock.now), feedback);
  const top = pending[0];
  if (!top) return null;

  return (
    <Card className="overflow-hidden border-gold/60 bg-gradient-to-br from-gold-50 to-card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-700">Just finished</p>
      <p className="mt-0.5 font-heading text-lg font-semibold leading-snug text-primary">How was {top.item.title}?</p>
      <p className="text-xs text-muted-foreground">One tap. If something was wrong, your Captain calls you within 2 hours.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button asChild variant="soft" size="lg" className="h-14">
          <Link href={`/feedback?item=${top.item.id}&rate=up`} aria-label={`Thumbs up for ${top.item.title}`}>
            <ThumbsUp className="!size-6 text-emerald-600 dark:text-emerald-400" /> Good
          </Link>
        </Button>
        <Button asChild variant="soft" size="lg" className="h-14">
          <Link href={`/feedback?item=${top.item.id}&rate=down`} aria-label={`Thumbs down for ${top.item.title}`}>
            <ThumbsDown className="!size-6 text-sev-1" /> Not good
          </Link>
        </Button>
      </div>
      {pending.length > 1 && (
        <Link href="/feedback" className="mt-3 flex items-center justify-center gap-1 text-xs font-semibold text-gold-700">
          {pending.length - 1} more to rate <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- open cases
export function OpenCasesCard() {
  const cases = useCases();
  const open = cases?.filter((c) => c.status !== "resolved" && c.status !== "closed") ?? [];
  if (!cases || open.length === 0) return null;
  return (
    <div className="space-y-2">
      {open.slice(0, 2).map((c) => (
        <Link key={c.id} href={`/case?id=${c.id}`} className="block">
          <Card interactive className="p-4">
            <div className="flex items-center justify-between">
              <SeverityBadge severity={c.severity} />
              <span className="flex items-center gap-1 text-xs font-semibold text-teal-ink">
                We're on it <ChevronRight className="size-3.5" aria-hidden />
              </span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm font-semibold text-primary">{c.title}</p>
            <SlaTimer c={c} className="mt-3 !p-3" />
          </Card>
        </Link>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- evening brief teaser
export function BriefTeaser() {
  const clock = useTripClock();
  const day = clock && clock.phase !== "after" ? Math.min((clock.currentDay ?? 0) + 1, clock.dayCount) : null;
  const brief = useEveningBrief(day);
  if (!clock || !brief || clock.phase === "after") return null;
  return (
    <Link href="/brief" className="block">
      <Card interactive className="flex items-start gap-3 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-teal ring-1 ring-white/10">
          <BellRing className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-primary">Evening brief: Day {brief.day_number}</p>
          <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{brief.content}</p>
          <p className="mt-1 text-[11px] font-semibold text-teal-ink">
            {brief.delivered_push ? `Delivered ${brief.delivered_at ? formatDateTime(brief.delivered_at) : ""}` : "Arrives at 8:00 pm Bali time"}
          </p>
        </div>
        <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Card>
    </Link>
  );
}

// ---------------------------------------------------------------- pre-trip surprise prompt
/** Pre-trip only: offers to arrange a surprise for a special occasion. */
export function SurprisePrompt() {
  const clock = useTripClock();
  if (!clock || clock.phase !== "before") return null;
  return (
    <Link href="/surprise" className="block">
      <Card interactive className="flex items-center gap-3 border-teal-ink/25 bg-gradient-to-br from-teal-wash to-card p-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-bright to-teal text-ink">
          <Gift className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-[15px] font-semibold leading-snug text-primary">Planning a surprise?</p>
          <p className="text-xs leading-5 text-muted-foreground">Let us help arrange something special: a birthday, an anniversary, a proposal.</p>
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Card>
    </Link>
  );
}

// ---------------------------------------------------------------- thank your captain prompt
export function ReviewPromptCard() {
  const clock = useTripClock();
  const reviews = useReviews();
  const people = useCaptain();
  const hasOpenSevere = useHasOpenSevereCase();
  if (!clock || !reviews || !people?.captain) return null;
  const lastEvening = clock.phase === "after" || (clock.phase === "during" && (clock.currentDay ?? 0) >= clock.dayCount - 1 && clock.localHour >= 20);
  if (!lastEvening || hasOpenSevere || reviews.length > 0) return null;
  const first = people.captain.full_name.split(" ")[0];
  return (
    <Link href="/review" className="block">
      <Card interactive className="flex items-center gap-4 border-gold/60 bg-gradient-to-br from-gold-50 to-card p-4">
        <Avatar name={people.captain.full_name} size={52} tone="gold" />
        <div className="min-w-0 flex-1">
          <p className="font-heading text-lg font-semibold leading-snug text-primary">Thank {first}?</p>
          <p className="text-xs text-muted-foreground">Your words help the next family choose.</p>
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Card>
    </Link>
  );
}

// ---------------------------------------------------------------- quick actions
export function QuickActions() {
  const actions = [
    { href: "/edit", label: "Edit booking", hint: "See the price first", icon: PencilLine },
    { href: "/promise-lock", label: "Promise Lock", hint: "What you were sold", icon: Lock },
    { href: "/vouchers", label: "Vouchers", hint: "Works offline", icon: Ticket },
    { href: "/forex", label: "Forex and money", hint: "INR to IDR and tips", icon: Banknote },
    { href: "/activities", label: "Things to do", hint: "Add-ons near you", icon: MapPin },
    { href: "/quests", label: "Side quests", hint: "Picked for your trip", icon: Compass },
    { href: "/splits", label: "Split expenses", hint: "Who paid, who owes", icon: Wallet },
    { href: "/surprise", label: "Plan a surprise", hint: "Birthdays, proposals", icon: Gift },
    { href: "/memories", label: "Memories", hint: "Photos and trip reels", icon: Camera },
    { href: "/share", label: "Share and refer", hint: "Family link", icon: Share2 },
    { href: "/contacts", label: "Captain and contacts", hint: "Emergency numbers", icon: Contact },
    { href: "/timeline", label: "Trip timeline", hint: "Every change, recorded", icon: ShieldCheck },
  ];
  return (
    <div className="grid grid-cols-2 gap-3">
      {actions.map((a) => (
        <Link key={a.href} href={a.href} className="group rounded-2xl border border-border/70 bg-card p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-teal-ink/40 hover:shadow-lift active:scale-[0.98] dark:shadow-none">
          <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-teal-ink transition group-hover:bg-teal-wash">
            <a.icon className="size-[18px]" aria-hidden />
          </span>
          <p className="mt-2.5 text-sm font-semibold text-primary">{a.label}</p>
          <p className="text-xs text-muted-foreground">{a.hint}</p>
        </Link>
      ))}
    </div>
  );
}

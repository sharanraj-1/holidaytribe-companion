"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Copy,
  Maximize2,
  Phone,
  ShieldCheck,
  Star,
  Ticket,
  Check,
  Leaf,
  Drumstick,
} from "lucide-react";
import { toast } from "sonner";
import { BackdropHeader, GlassLink } from "@/components/shared/backdrop";
import { PageHeader, EmptyState } from "@/components/shared/common";
import { ExploreVideos } from "@/components/trip/explore-videos";
import { ITEM_ICON } from "@/components/trip/home-cards";
import { NearbyActivities } from "@/components/trip/nearby-activities";
import { SideQuests } from "@/components/trip/side-quests";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useDayCard, useFeedbackList, useTrip, useTripClock, useVouchers } from "@/lib/data/hooks";
import { completedServices } from "@/lib/logic/trip";
import { dayImageUrl } from "@/lib/mock/tripData";
import { formatDay, formatHm } from "@/lib/time/dates";
import { cn, telHref } from "@/lib/utils";
import type { DayItem, Voucher } from "@/lib/types";
import { CalendarX2 } from "lucide-react";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Address copied");
  } catch {
    toast.error("Could not copy. Long-press the address instead.");
  }
}

export function DayView({ n }: { n: number }) {
  const card = useDayCard(n);
  const trip = useTrip();
  const clock = useTripClock();
  const vouchers = useVouchers();
  const feedback = useFeedbackList();
  const [paidOpen, setPaidOpen] = useState(false);
  const [showAddr, setShowAddr] = useState<DayItem | null>(null);

  if (card === null || !trip || !clock) return <div className="space-y-3 p-4"><Skeleton className="h-24" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>;
  if (!card) {
    return (
      <div className="p-4">
        <PageHeader title="Day not found" back="/" />
        <EmptyState icon={CalendarX2} title="That day is not in your trip" body="Your trip has days 1 to 8." action={<Button asChild><Link href="/">Back to trip</Link></Button>} />
      </div>
    );
  }

  const vById = new Map<string, Voucher>((vouchers ?? []).map((v) => [v.id, v]));
  const done = new Set(completedServices([card], trip, clock.now).map((s) => s.item.id));
  const rated = new Set((feedback ?? []).map((f) => f.item_id));
  const isToday = clock.currentDay === n;
  const dayCount = clock.dayCount;

  return (
    <div className="pb-6">
      <BackdropHeader
        image={dayImageUrl(card)}
        title={`Day ${n}`}
        subtitle={`${formatDay(card.date, { weekday: "long", day: "numeric", month: "long" })}`}
        back="/"
        right={
          <div className="flex gap-1">
            <GlassLink href={`/day/${Math.max(1, n - 1)}`} label="Previous day" disabled={n <= 1}><ChevronLeft className="size-5" /></GlassLink>
            <GlassLink href={`/day/${Math.min(dayCount, n + 1)}`} label="Next day" disabled={n >= dayCount}><ChevronRight className="size-5" /></GlassLink>
          </div>
        }
      >
        <div className="mt-10">
          <p className="font-heading text-xl font-semibold leading-snug">{card.title}</p>
          {/* Same lime TODAY marker as the day tile on Trip Home */}
          {isToday && <Badge className="mt-2 bg-lime text-ink">Today</Badge>}
        </div>
        <div className="glass mt-4 rounded-2xl p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-sm">
              <CloudRain className="size-4 shrink-0 text-teal-ink" aria-hidden />
              <span>{card.weather.condition}, {card.weather.rain_chance_pct}% chance of rain.</span>
            </div>
            <div className="text-right">
              <p className="tabular font-heading text-3xl font-semibold leading-none">{card.weather.high_c}°</p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-300">low {card.weather.low_c}°</p>
            </div>
          </div>
          {card.weather.note && <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-300">{card.weather.note}</p>}
          <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">Static forecast (prototype).</p>
        </div>
      </BackdropHeader>

      <div className="mt-4 space-y-4 px-4">

        <ol className="space-y-3">
          {card.items.map((item) => {
            const Icon = ITEM_ICON[item.type];
            const voucher = item.voucher_id ? vById.get(item.voucher_id) : undefined;
            const finished = done.has(item.id);
            const canRate = finished && !rated.has(item.id);
            return (
              <li key={item.id}>
                <Card className={cn("p-4", finished && isToday && "opacity-90")}>
                  <div className="flex items-start gap-3">
                    <div className="flex w-14 shrink-0 flex-col items-center">
                      <span className="tabular rounded-lg bg-secondary px-2 py-1 text-xs font-bold text-primary">{formatHm(item.time)}</span>
                      <span className="mt-2 flex size-9 items-center justify-center rounded-full bg-teal-wash text-teal-ink">
                        <Icon className="size-[18px]" aria-hidden />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-heading text-base font-semibold leading-snug text-primary">{item.title}</p>
                      {item.end_time && <p className="text-xs text-muted-foreground">until {formatHm(item.end_time)}</p>}
                      {item.description && <p className="mt-1 text-sm leading-5 text-foreground/80">{item.description}</p>}

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.type !== "free" && (
                          item.included ? <Badge variant="success"><Check className="size-3" />Included</Badge> : <Badge variant="warning">Not included</Badge>
                        )}
                        {item.meal && (
                          <Badge variant={item.meal.veg ? "success" : "muted"}>
                            {item.meal.veg ? <Leaf className="size-3" /> : <Drumstick className="size-3" />}
                            {item.meal.veg ? "Vegetarian" : "Non-veg"}
                          </Badge>
                        )}
                        {finished && <Badge variant="muted">Done</Badge>}
                      </div>

                      {item.driver_name && (
                        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-secondary/70 p-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-primary">{item.driver_name}</p>
                            <p className="text-xs text-muted-foreground">{item.driver_phone}</p>
                          </div>
                          {item.driver_phone && (
                            <Button asChild size="sm" variant="default">
                              <a href={telHref(item.driver_phone)} aria-label={`Call ${item.driver_name}`}><Phone /> Call</a>
                            </Button>
                          )}
                        </div>
                      )}

                      {item.address_local_script && (
                        <div className="mt-2 rounded-xl border border-border/80 p-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Address (show to driver)</p>
                          <p className="mt-0.5 text-sm text-primary">{item.address_local_script}</p>
                          {item.address_english && <p className="text-xs text-muted-foreground">{item.address_english}</p>}
                          <div className="mt-2 flex gap-2">
                            <Button variant="soft" size="xs" onClick={() => setShowAddr(item)}><Maximize2 /> Show big</Button>
                            <Button variant="soft" size="xs" onClick={() => copyText(item.address_local_script!)}><Copy /> Copy</Button>
                          </div>
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap gap-2">
                        {voucher && (
                          <Button asChild variant="outline" size="xs">
                            <Link href={`/voucher/${voucher.id}`}>
                              <Ticket /> {voucher.status === "ready" ? "Open voucher" : voucher.status === "pending" ? "Voucher pending" : "Voucher cancelled"}
                            </Link>
                          </Button>
                        )}
                        {canRate && (
                          <Button asChild variant="gold" size="xs">
                            <Link href={`/feedback?item=${item.id}`}><Star /> Rate this</Link>
                          </Button>
                        )}
                        {finished && rated.has(item.id) && <span className="flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-300"><Check className="size-3.5" />Rated</span>}
                      </div>
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>

        <ExploreVideos day={n} />
        <NearbyActivities day={n} />
        <SideQuests day={n} />

        <button
          onClick={() => setPaidOpen(true)}
          className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-gold bg-gold-50 p-4 text-left active:scale-[0.99]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold text-ink"><ShieldCheck className="size-5" aria-hidden /></span>
          <span>
            <span className="block font-semibold text-primary">Already paid</span>
            <span className="block text-xs text-muted-foreground">Tap to show this card if anyone asks for extra money</span>
          </span>
        </button>

        <div className="rounded-2xl bg-secondary p-4 text-center text-sm">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">24x7 support</p>
          <a href={telHref(trip.meta.support_phone_24x7)} className="font-heading text-xl font-semibold text-primary">{trip.meta.support_phone_24x7}</a>
        </div>
      </div>

      <Sheet open={paidOpen} onOpenChange={setPaidOpen}>
        <SheetContent className="text-center">
          <SheetTitle className="pr-0">ALREADY PAID</SheetTitle>
          <SheetDescription className="sr-only">Show this card to anyone asking for extra charges</SheetDescription>
          <div className="mt-4 rounded-2xl bg-ink p-6 text-white ring-1 ring-white/10">
            <ShieldCheck className="mx-auto size-12 text-gold" aria-hidden />
            <p className="mt-3 font-heading text-3xl font-semibold">Paid in full</p>
            <p className="mt-1 text-gold-200">Holiday Tribe booking {trip.booking_id}</p>
            <p className="mt-4 text-sm leading-6 text-white/80">{card.already_paid_note}</p>
          </div>
          <Button asChild variant="sos" size="lg" className="mt-4 w-full">
            <a href={telHref(trip.meta.support_phone_24x7)}><Phone /> Call 24x7: {trip.meta.support_phone_24x7}</a>
          </Button>
        </SheetContent>
      </Sheet>

      <Sheet open={Boolean(showAddr)} onOpenChange={(v) => !v && setShowAddr(null)}>
        <SheetContent>
          <SheetTitle>Please take me here</SheetTitle>
          <SheetDescription className="sr-only">Address in local script for your driver</SheetDescription>
          <div className="mt-4 rounded-2xl border-2 border-primary p-5 text-center">
            <p className="font-heading text-2xl font-semibold leading-snug text-primary">{showAddr?.address_local_script}</p>
            <p className="mt-3 text-sm text-muted-foreground">{showAddr?.address_english}</p>
          </div>
          {showAddr?.driver_phone && (
            <Button asChild variant="default" size="lg" className="mt-4 w-full">
              <a href={telHref(showAddr.driver_phone)}><Phone /> Call {showAddr.driver_name}</a>
            </Button>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}


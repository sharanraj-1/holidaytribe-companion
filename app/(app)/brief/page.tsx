"use client";

import Link from "next/link";
import { useState } from "react";
import { BellRing, CloudRain, Leaf, MessageSquareText, Phone, ShieldCheck, Backpack, Check, Drumstick, X, Car } from "lucide-react";
import { BackdropHeader } from "@/components/shared/backdrop";
import { EmptyState, PageHeader } from "@/components/shared/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCaptain, useDayCard, useEveningBrief, useTripClock } from "@/lib/data/hooks";
import { BALI_IMAGES } from "@/lib/mock/tripData";
import { formatDateTime, formatDay, formatHm } from "@/lib/time/dates";
import { telHref } from "@/lib/utils";

/** Evening Brief: tomorrow's plan, delivered at 8 pm destination time by push, with an SMS fallback (PRD E2). */
export default function BriefPage() {
  const clock = useTripClock();
  const people = useCaptain();
  const day = clock && clock.phase !== "after" ? Math.min((clock.currentDay ?? 0) + 1, clock.dayCount) : null;
  const brief = useEveningBrief(day);
  const card = useDayCard(day ?? 1);
  const [packed, setPacked] = useState<Set<string>>(new Set());

  if (!clock || brief === null || card === null || !people) return <div className="space-y-3 p-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;

  if (!day || !brief || !card) {
    return (
      <div className="pb-6">
        <PageHeader title="Evening brief" back="/more" />
        <div className="px-4">
          <EmptyState icon={BellRing} title="No more briefs" body="Your trip is over, so there is nothing to prepare for tomorrow. Welcome home." action={<Button asChild><Link href="/review">Thank your Captain</Link></Button>} />
        </div>
      </div>
    );
  }

  const d = brief.data;
  const toggle = (item: string) => setPacked((cur) => { const n = new Set(cur); if (n.has(item)) n.delete(item); else n.add(item); return n; });
  const captainFirst = people.captain?.full_name.split(" ")[0] ?? "Your Captain";

  return (
    <div className="pb-6">
      {/* Sunset backdrop: the brief lands at 8 pm, when the light goes golden */}
      <BackdropHeader
        image={BALI_IMAGES.day6_sunset}
        title="Evening brief"
        subtitle={`Tomorrow: Day ${day}, ${formatDay(card.date, { weekday: "long", day: "numeric", month: "short" })}`}
        back="/more"
        className="pb-6"
      />
      <div className="mt-4 space-y-4 px-4">
        <Card className={brief.delivered_push ? "border-teal-ink/30 bg-teal-wash p-4" : "border-gold/60 bg-gold-50 p-4"}>
          <div className="flex items-start gap-3">
            <BellRing className={brief.delivered_push ? "mt-0.5 size-5 text-teal-ink" : "mt-0.5 size-5 text-gold-700"} aria-hidden />
            <div className="text-sm">
              {brief.delivered_push ? (
                <>
                  <p className="font-semibold text-primary">Delivered {brief.delivered_at ? formatDateTime(brief.delivered_at) : ""}</p>
                  <p className="text-foreground/80">Pushed to this phone. Saved here so it works offline.</p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-primary">Arrives tonight at 8:00 pm Bali time</p>
                  <p className="text-muted-foreground">This is a preview. Want to see the delivery? <Link href="/demo" className="font-semibold text-teal-ink underline-offset-2 hover:underline">Skip the demo clock to 8 pm</Link>.</p>
                </>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <p className="font-heading text-lg font-semibold text-primary">{card.title}</p>
          <p className="mt-2 text-sm leading-6 text-foreground/85">{brief.content}</p>
        </Card>

        <Card className="p-4">
          <p className="mb-2 flex items-center gap-2 font-heading text-base font-semibold text-primary"><CloudRain className="size-4 text-teal-ink" aria-hidden /> Weather</p>
          <p className="text-sm">{d.weather}</p>
          {card.weather.note && <p className="mt-1 text-xs text-muted-foreground">{card.weather.note}</p>}
        </Card>

        <Card className="p-4">
          <p className="mb-3 flex items-center gap-2 font-heading text-base font-semibold text-primary"><Car className="size-4 text-teal-ink" aria-hidden /> Pickups and drivers</p>
          {d.pickups.length === 0 ? (
            <p className="text-sm text-muted-foreground">No fixed pickups. Your day is free.</p>
          ) : (
            <ul className="space-y-3">
              {d.pickups.map((p, i) => (
                <li key={i} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-primary"><span className="tabular mr-2 rounded bg-secondary px-1.5 py-0.5 text-xs">{formatHm(p.time)}</span>{p.title}</p>
                    {p.driver_name && <p className="text-xs text-muted-foreground">{p.driver_name} · {p.driver_phone}</p>}
                  </div>
                  {p.driver_phone && <Button asChild size="icon" variant="soft" className="size-10 shrink-0"><a href={telHref(p.driver_phone)} aria-label={`Call ${p.driver_name}`}><Phone /></a></Button>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <p className="mb-3 font-heading text-base font-semibold text-primary">What is included</p>
          {d.meals.length === 0 ? (
            <p className="text-sm text-muted-foreground">No meals are scheduled.</p>
          ) : (
            <ul className="space-y-2">
              {d.meals.map((m, i) => (
                <li key={i} className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-primary">{m.label}</span>
                  <span className="flex gap-1.5">
                    {m.included ? <Badge variant="success"><Check className="size-3" />Included</Badge> : <Badge variant="warning"><X className="size-3" />Not included</Badge>}
                    <Badge variant={m.veg ? "success" : "muted"}>{m.veg ? <Leaf className="size-3" /> : <Drumstick className="size-3" />}{m.veg ? "Veg" : "Non-veg"}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <p className="mb-3 flex items-center gap-2 font-heading text-base font-semibold text-primary"><Backpack className="size-4 text-teal-ink" aria-hidden /> What to carry</p>
          <ul className="space-y-2">
            {d.carry_items.map((it) => (
              <li key={it}>
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <input type="checkbox" checked={packed.has(it)} onChange={() => toggle(it)} className="mt-0.5 size-5 shrink-0 accent-teal-deep dark:accent-teal" />
                  <span className={packed.has(it) ? "text-muted-foreground line-through" : "text-primary"}>{it}</span>
                </label>
              </li>
            ))}
          </ul>
        </Card>

        {d.already_paid.length > 0 && (
          <Card className="border-gold/60 bg-gold-50 p-4">
            <p className="mb-2 flex items-center gap-2 font-heading text-base font-semibold text-primary"><ShieldCheck className="size-4 text-gold-700" aria-hidden /> Already paid reminder</p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-primary">
              {d.already_paid.map((a) => <li key={a}>{a}</li>)}
            </ul>
            <Button asChild variant="gold" size="sm" className="mt-3"><Link href={`/day/${day}`}>Open Day {day} to show the paid card</Link></Button>
          </Card>
        )}

        <Card className="p-4">
          <p className="mb-2 flex items-center gap-2 font-heading text-base font-semibold text-primary"><MessageSquareText className="size-4 text-teal-ink" aria-hidden /> SMS fallback</p>
          <div className="rounded-2xl rounded-tl-md bg-secondary p-3 text-sm leading-5">{brief.content_sms}</div>
          <p className="mt-2 text-xs text-muted-foreground">
            {brief.delivered_sms ? "SMS would be sent" : "At 8:00 pm an SMS copy would be sent"} to your phone so you still get it with no data. Prototype: no SMS gateway is connected, so nothing is actually sent.
          </p>
        </Card>

        <p className="text-center text-xs text-muted-foreground">Questions? {captainFirst} is one tap away on the <Link href="/help" className="font-semibold text-teal-ink">Avni tab</Link>.</p>
      </div>
    </div>
  );
}

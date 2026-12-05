"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Clock, MapPin, Star } from "lucide-react";
import { toast } from "sonner";
import { ImageBackdrop } from "@/components/shared/backdrop";
import { Avatar } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cancelRequest, activeRequestFor, saveRequest } from "@/lib/data/requestActions";
import { useCaptain, useRequests, useTrip } from "@/lib/data/hooks";
import { activitiesForDay, activityToAddOn, durationLabel, type Activity } from "@/lib/mock/activities";
import { priceSentence, type AddOn } from "@/lib/mock/addons";
import { cn, errorMessage, formatInr } from "@/lib/utils";

/**
 * Add-to-trip flow shared by the Day View section and the /activities page. Tapping "Add to trip"
 * saves a request on this device (not a booking) and opens a sheet saying what happens next.
 * A failed save shows an error, never the confirmation.
 */
export function useAddOnFlow() {
  const requests = useRequests();
  const captain = useCaptain();
  const trip = useTrip();
  const [open, setOpen] = useState<AddOn | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const isRequested = (a: Pick<AddOn, "id">) => Boolean(activeRequestFor(requests, "addon", a.id));

  const add = async (a: AddOn) => {
    if (isRequested(a)) return setOpen(a); // already saved: reopen the sheet so it can be cancelled
    setBusy(a.id);
    try {
      await saveRequest({
        type: "addon",
        ref: a.id,
        title: a.name,
        day_number: a.day ?? null,
        details: { price_inr: a.priceInr, price_unit: a.unit, duration: a.durationLabel },
      });
      setOpen(a);
    } catch (e) {
      toast.error(`Could not save your request: ${errorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const cancel = async (a: AddOn) => {
    const req = activeRequestFor(requests, "addon", a.id);
    if (!req) return setOpen(null);
    try {
      await cancelRequest(req.id);
      toast.success(`Request for ${a.name} cancelled.`);
      setOpen(null);
    } catch (e) {
      toast.error(`Could not cancel the request: ${errorMessage(e)}`);
    }
  };

  const captainName = captain?.captain?.full_name ?? "Aastha Mehra";
  const first = captainName.split(" ")[0];
  const travellers = trip?.traveller_count ?? 4;

  const sheet = (
    <Sheet open={Boolean(open)} onOpenChange={(v) => !v && setOpen(null)}>
      <SheetContent>
        {open && (
          <>
            <SheetTitle className="pr-10">{open.name}</SheetTitle>
            <SheetDescription className="text-xs">
              {open.day ? `Day ${open.day} · ` : ""}{open.durationLabel} · {priceSentence(open, travellers, formatInr)}
            </SheetDescription>
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-gold/60 bg-gold-50 p-4">
              <Avatar name={captainName} size={44} tone="gold" />
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-gold-700">
                  <Check className="size-3.5" aria-hidden /> Request noted
                </p>
                <p className="mt-1 text-sm leading-6">
                  Your Captain {first} will check availability and get back to you. No charge until you confirm.
                </p>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-4 text-muted-foreground">
              Prototype: this request is saved on this phone only. No Captain is notified yet and nothing is booked or charged.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="ghost" onClick={() => void cancel(open)}>Cancel request</Button>
              <Button onClick={() => setOpen(null)}>Done</Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );

  return { isRequested, add, busy, sheet, travellers };
}

export function ActivityCard({
  activity,
  requested,
  busy,
  onAdd,
  showDay,
}: {
  activity: Activity;
  requested: boolean;
  busy: boolean;
  onAdd: () => void;
  showDay?: boolean;
}) {
  return (
    <li className="group flex gap-3 rounded-2xl border border-border/70 bg-card p-3 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-teal-ink/35 hover:shadow-lift dark:shadow-none">
      <div className="relative size-24 shrink-0 overflow-hidden rounded-xl">
        <ImageBackdrop src={activity.image} sizes="96px" overlayClassName="bg-black/5" className="[&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-110" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="line-clamp-2 font-heading text-[15px] font-semibold leading-snug text-primary">{activity.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1" aria-label={`Rated ${activity.rating} out of 5`}>
            <Star className="size-3 fill-gold text-gold" aria-hidden />
            <b className="font-semibold text-foreground">{activity.rating.toFixed(1)}</b>
            <span>({activity.reviews.toLocaleString("en-IN")})</span>
          </span>
          <span className="flex items-center gap-1"><Clock className="size-3" aria-hidden />{durationLabel(activity.durationH)}</span>
          <span className="flex items-center gap-1"><MapPin className="size-3" aria-hidden />{activity.distanceKm} km</span>
          {showDay && <span className="rounded-full bg-teal-wash px-1.5 py-px font-semibold text-teal-ink">Day {activity.day}</span>}
        </div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <p className="tabular text-sm font-bold text-primary">
            {formatInr(activity.priceInr)}
            <span className="text-[11px] font-normal text-muted-foreground"> /person</span>
          </p>
          <Button
            size="xs"
            variant={requested ? "soft" : "accent"}
            onClick={onAdd}
            loading={busy}
            aria-label={requested ? `${activity.name}: requested, tap to review` : `Add ${activity.name} to trip`}
          >
            {requested ? <><Check /> Requested</> : "Add to trip"}
          </Button>
        </div>
      </div>
    </li>
  );
}

/** "Things to do nearby" section on the Day View. */
export function NearbyActivities({ day }: { day: number }) {
  const flow = useAddOnFlow();
  const items = activitiesForDay(day);
  if (items.length === 0) return null;
  return (
    <section id="nearby" aria-labelledby="nearby-title" className="scroll-mt-20">
      <div className="mb-2 flex items-end justify-between gap-2">
        <div>
          <h2 id="nearby-title" className="font-heading text-lg font-semibold text-primary">Things to do nearby</h2>
          <p className="text-xs text-muted-foreground">Add-ons your Captain can arrange. Nothing is charged until you confirm.</p>
        </div>
        <Link href="/activities" className={cn("flex shrink-0 items-center gap-0.5 text-xs font-semibold text-teal-ink")}>
          See all <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      <ul className="space-y-2.5">
        {items.map((a) => (
          <ActivityCard key={a.id} activity={a} requested={flow.isRequested(a)} busy={flow.busy === a.id} onAdd={() => void flow.add(activityToAddOn(a))} />
        ))}
      </ul>
      {flow.sheet}
    </section>
  );
}

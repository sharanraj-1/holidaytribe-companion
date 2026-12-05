"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Brain,
  Bike,
  Camera,
  Check,
  Crown,
  Droplets,
  Flame,
  Flower2,
  IceCreamCone,
  Leaf,
  Martini,
  Mic,
  PartyPopper,
  PawPrint,
  Pizza,
  Palette,
  Ship,
  Soup,
  Sparkles,
  Sunset,
  Volleyball,
  Waves,
  Compass,
} from "lucide-react";
import { toast } from "sonner";
import { ImageBackdrop } from "@/components/shared/backdrop";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useAddOnFlow } from "@/components/trip/nearby-activities";
import { useTrip } from "@/lib/data/hooks";
import { unitLabel } from "@/lib/mock/addons";
import { TYPE_INFO, TYPE_ORDER, questsForDay, questsForType, type QuestIcon, type SideQuest } from "@/lib/mock/sideQuests";
import { getDb } from "@/lib/offline/db";
import type { TripType } from "@/lib/types";
import { cn, errorMessage, formatInr } from "@/lib/utils";

const ICONS: Record<QuestIcon, React.ComponentType<{ className?: string }>> = {
  flame: Flame, sparkles: Sparkles, sunset: Sunset, camera: Camera, flower: Flower2, bike: Bike, soup: Soup, brain: Brain,
  palette: Palette, leaf: Leaf, waves: Waves, droplets: Droplets, pawprint: PawPrint, pizza: Pizza, icecream: IceCreamCone,
  trees: Leaf, martini: Martini, mic: Mic, volleyball: Volleyball, ship: Ship, crown: Crown, party: PartyPopper,
};

/** The trip type from the booking (older saved trips have none, so they count as a family trip), and a way to change it. */
export function useTripType() {
  const trip = useTrip();
  const type: TripType = trip?.trip_type ?? "family";
  const setType = async (t: TripType) => {
    if (!trip) return;
    try {
      await getDb().trips.update(trip.id, { trip_type: t });
      toast.success(`Trip type set to ${TYPE_INFO[t].label.toLowerCase()}.`);
    } catch (e) {
      toast.error(`Could not change the trip type: ${errorMessage(e)}`);
    }
  };
  return { type, setType, ready: Boolean(trip) };
}

function QuestCard({ quest, requested, busy, onAdd }: { quest: SideQuest; requested: boolean; busy: boolean; onAdd: () => void }) {
  const Icon = ICONS[quest.icon];
  return (
    <li className="group relative h-[272px] w-[224px] shrink-0 snap-start overflow-hidden rounded-3xl text-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <ImageBackdrop src={quest.image} sizes="224px" overlayClassName="bg-gradient-to-b from-black/40 via-black/10 to-black/85" className="[&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105" />
      <div className="relative flex h-full flex-col justify-between p-3.5">
        <div className="flex items-start justify-between">
          {/* Trip type badge is teal (information); the Add to trip button below is lime (action) */}
          <span className="rounded-full border border-teal/40 bg-black/45 px-2.5 py-0.5 text-[11px] font-semibold text-teal backdrop-blur-md">{TYPE_INFO[quest.type].label}</span>
          <span className="flex size-9 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm"><Icon className="size-[18px]" aria-hidden /></span>
        </div>
        <div>
          <p className="line-clamp-3 font-heading text-[15px] font-semibold leading-snug drop-shadow">{quest.name}</p>
          <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-white/80">{quest.blurb}</p>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <p className="tabular text-base font-bold leading-none">{formatInr(quest.priceInr)}</p>
              <p className="mt-0.5 text-[10px] text-white/75">{unitLabel(quest.unit)}{quest.note ? ` ${quest.note}` : ""} · {quest.durationLabel}</p>
            </div>
            <Button
              size="xs"
              variant={requested ? "soft" : "accent"}
              onClick={onAdd}
              loading={busy}
              aria-label={requested ? `${quest.name}: requested, tap to review` : `Add ${quest.name} to trip`}
            >
              {requested ? <><Check /> Requested</> : "Add to trip"}
            </Button>
          </div>
        </div>
      </div>
    </li>
  );
}

/**
 * Side quests: suggestions matched to the trip type. On the Trip Home and /quests it has a trip type
 * badge and pills to browse other types. On a Day View (`day` given) it shows the 2-3 quests that fit
 * where the traveller is that day.
 */
export function SideQuests({ day }: { day?: number }) {
  const { type, setType, ready } = useTripType();
  const flow = useAddOnFlow();
  const [tab, setTab] = useState<"you" | TripType>("you");
  const [changing, setChanging] = useState(false);
  if (!ready) return null;

  const shown: TripType = tab === "you" ? type : tab;
  const quests = day ? questsForDay(type, day) : questsForType(shown);
  if (quests.length === 0) return null;
  const others = TYPE_ORDER.filter((t) => t !== type);

  return (
    <section aria-labelledby={`quests-${day ?? "all"}`} className={day ? "" : "px-0"}>
      <div className={cn("mb-2 flex items-end justify-between gap-2", !day && "px-4")}>
        <div>
          <h2 id={`quests-${day ?? "all"}`} className="font-heading text-lg font-semibold text-primary">
            {day ? `Side quests for your ${TYPE_INFO[type].label.toLowerCase()} trip` : "Side quests"}
          </h2>
          <p className="text-xs text-muted-foreground">{day ? "Close to where you are today." : TYPE_INFO[shown].headline}</p>
        </div>
        {day ? (
          <Link href="/quests" className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-teal-ink">See all <ArrowRight className="size-3.5" aria-hidden /></Link>
        ) : (
          <button onClick={() => setChanging(true)} className="flex shrink-0 items-center gap-1.5 rounded-full border border-teal-ink/30 bg-teal-wash px-3 py-1 text-xs font-semibold text-teal-ink" aria-label={`Your trip type: ${TYPE_INFO[type].label}. Change`}>
            <Compass className="size-3.5" aria-hidden /> Your trip type: {TYPE_INFO[type].label}
          </button>
        )}
      </div>

      {!day && (
        <div role="tablist" aria-label="Side quest types" className="scrollbar-none mb-3 flex scroll-px-4 gap-2 overflow-x-auto px-4 pb-1">
          {[{ id: "you" as const, label: "For you" }, ...others.map((t) => ({ id: t, label: TYPE_INFO[t].plural }))].map((p) => {
            const on = tab === p.id;
            return (
              <button key={p.id} role="tab" aria-selected={on} onClick={() => setTab(p.id)} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition", on ? "bg-ink text-white dark:bg-lime dark:text-ink" : "border border-border bg-card text-muted-foreground hover:text-foreground")}>
                {p.label}
              </button>
            );
          })}
        </div>
      )}
      {!day && tab !== "you" && <p className="mb-2 px-4 text-xs text-muted-foreground">Browsing {TYPE_INFO[tab].plural.toLowerCase()} picks. Your trip type is {TYPE_INFO[type].label.toLowerCase()}.</p>}

      <ul className={cn("scrollbar-none flex snap-x scroll-px-4 gap-3 overflow-x-auto pb-2", day ? "-mx-4 px-4" : "px-4")}>
        {quests.map((q) => (
          <QuestCard key={q.id} quest={q} requested={flow.isRequested(q)} busy={flow.busy === q.id} onAdd={() => void flow.add(q)} />
        ))}
      </ul>
      {!day && <p className="mt-1 px-4 text-[11px] text-muted-foreground">Venues, prices and durations are illustrative in this prototype.</p>}
      {flow.sheet}

      <Sheet open={changing} onOpenChange={setChanging}>
        <SheetContent>
          <SheetTitle className="pr-10">Who is travelling?</SheetTitle>
          <SheetDescription>This tunes your side quests. You can still browse every type.</SheetDescription>
          <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup">
            {TYPE_ORDER.map((t) => (
              <button
                key={t}
                role="radio"
                aria-checked={type === t}
                onClick={() => void setType(t).then(() => { setTab("you"); setChanging(false); })}
                className={cn("rounded-2xl border-2 p-3 text-left transition active:scale-[0.98]", type === t ? "border-teal-ink bg-teal-wash" : "border-border bg-card hover:border-teal-ink/40")}
              >
                <span className="flex items-center justify-between font-heading text-sm font-semibold text-primary">{TYPE_INFO[t].label}{type === t && <Check className="size-4 text-teal-ink" aria-hidden />}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{TYPE_INFO[t].headline}</span>
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
}

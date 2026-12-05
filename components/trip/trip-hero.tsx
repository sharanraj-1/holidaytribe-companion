"use client";

import { CalendarDays, MapPin, Users } from "lucide-react";
import { ImageBackdrop } from "@/components/shared/backdrop";
import { useTicker } from "@/components/shared/common";
import { Progress } from "@/components/ui/progress";
import { useDayCards, useTrip, useTripClock } from "@/lib/data/hooks";
import { tripImageUrl } from "@/lib/mock/tripData";
import { departureInstant } from "@/lib/time/demoClock";
import { formatDateRange } from "@/lib/time/dates";

/** Active trip dashboard header: destination photo, trip name and dates, with a glass card for the countdown or "Day N of M". */
export function TripHero() {
  const trip = useTrip();
  const clock = useTripClock();
  const cards = useDayCards();
  useTicker(30_000);
  if (!trip || !clock) return null;

  const today = cards?.find((c) => c.day_number === clock.currentDay);
  let headline: React.ReactNode;
  let sub: string;
  let progress = 0;

  if (clock.phase === "before") {
    const ms = Math.max(0, departureInstant(trip).getTime() - clock.now.getTime());
    const d = Math.floor(ms / 86_400_000);
    const h = Math.floor((ms % 86_400_000) / 3_600_000);
    const m = Math.floor((ms % 3_600_000) / 60_000);
    headline = (
      <div className="flex items-end gap-4">
        {[
          [d, "days"],
          [h, "hours"],
          [m, "min"],
        ].map(([v, l]) => (
          <div key={l as string} className="text-center">
            <p className="tabular font-heading text-5xl font-semibold leading-none">{String(v).padStart(2, "0")}</p>
            <p className="mt-1 text-[11px] uppercase tracking-wider text-zinc-600 dark:text-zinc-300">{l}</p>
          </div>
        ))}
      </div>
    );
    sub = "until you fly (06:30 IST departure)";
    progress = 0;
  } else if (clock.phase === "during") {
    const day = clock.currentDay!;
    headline = (
      <p className="font-heading text-4xl font-semibold leading-tight">
        Day {day} <span className="text-zinc-500 dark:text-zinc-400">of {clock.dayCount}</span>
      </p>
    );
    sub = today?.title ?? "Enjoy your trip";
    progress = Math.round((day / clock.dayCount) * 100);
  } else {
    headline = <p className="font-heading text-3xl font-semibold">Welcome home</p>;
    sub = "We hope it was worry-free.";
    progress = 100;
  }

  return (
    <section className="relative overflow-hidden rounded-b-[2rem] text-white">
      <ImageBackdrop src={tripImageUrl(trip)} priority overlayClassName="bg-gradient-to-b from-black/60 via-black/30 to-black/60" />
      <div className="relative px-5 pb-5 pt-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal">Booking {trip.booking_id}</p>
        <h1 className="mt-1 font-heading text-[2rem] font-semibold leading-tight">{trip.title}</h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/85">
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5" aria-hidden /> {trip.destination}
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-3.5" aria-hidden /> {formatDateRange(trip.start_date, trip.end_date)}
          </span>
          <span className="flex items-center gap-1.5">
            <Users className="size-3.5" aria-hidden /> {trip.traveller_count} travellers
          </span>
        </div>

        <div className="glass mt-16 rounded-2xl p-4 shadow-lift">
          {headline}
          <p className="mt-2 text-sm text-zinc-700 dark:text-zinc-300">{sub}</p>
          {clock.phase !== "before" && <Progress value={progress} className="mt-4 bg-black/10 dark:bg-white/15" label="Trip progress" />}
        </div>
      </div>
    </section>
  );
}

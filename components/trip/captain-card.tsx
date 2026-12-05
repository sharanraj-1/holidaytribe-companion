"use client";

import Link from "next/link";
import { Clock, MessageCircle, Phone, Languages, UserRoundCheck } from "lucide-react";
import { Avatar } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCaptain, useTrip } from "@/lib/data/hooks";
import { dateToZoned, formatHm } from "@/lib/time/dates";
import { telHref, whatsappHref } from "@/lib/utils";

/** Is the Captain on shift right now? Uses the real clock in IST (shifts are real-world, not demo-world). */
export function useCaptainOnShift(): { onShift: boolean; coverUntil: string } {
  const ist = dateToZoned(new Date(), "Asia/Kolkata");
  const onShift = ist.hour >= 8 && ist.hour < 21;
  return { onShift, coverUntil: "8:00 am IST" };
}

export function CaptainCard({ variant = "full" }: { variant?: "full" | "compact" }) {
  const people = useCaptain();
  const trip = useTrip();
  const { onShift, coverUntil } = useCaptainOnShift();

  if (!people || !trip) return <Skeleton className="h-36 w-full" />;
  const { captain, duty } = people;
  if (!captain) return null;
  const covering = !onShift && duty;
  const person = covering ? duty : captain;
  const hello = `Hi ${person.full_name.split(" ")[0]}, this is the ${trip.meta.traveller_names[0].split(" ")[0]} family. Booking ${trip.booking_id}.`;

  return (
    <Card className="overflow-hidden">
      {covering && (
        <div className="flex items-center gap-2 bg-gold-100 px-4 py-2 text-xs font-medium text-gold-700">
          <UserRoundCheck className="size-4" aria-hidden />
          {captain.full_name.split(" ")[0]} is off shift. {duty.full_name.split(" ")[0]} is covering till {coverUntil}.
        </div>
      )}
      <div className="flex items-center gap-4 p-4">
        <Avatar name={person.full_name} size={variant === "compact" ? 52 : 64} tone="gold" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-600">{covering ? "Duty Captain" : "Your Trip Captain"}</p>
          <p className="truncate font-heading text-xl font-semibold text-primary">{person.full_name}</p>
          {variant === "full" && (
            <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5">
                <Languages className="size-3.5" aria-hidden />
                {person.languages?.join(", ")}
              </p>
              {person.working_hours && (
                <p className="flex items-center gap-1.5">
                  <Clock className="size-3.5" aria-hidden />
                  {formatHm(person.working_hours.start)} to {formatHm(person.working_hours.end)} IST
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 px-4 pb-4">
        <Button asChild variant="soft" size="sm">
          <a href={whatsappHref(person.phone ?? trip.meta.support_phone_24x7, hello)} target="_blank" rel="noreferrer">
            <MessageCircle /> WhatsApp
          </a>
        </Button>
        <Button asChild variant="default" size="sm">
          <a href={telHref(person.phone ?? trip.meta.support_phone_24x7)}>
            <Phone /> Call
          </a>
        </Button>
      </div>
      {variant === "compact" && (
        <Link href="/contacts" className="block border-t border-border/70 px-4 py-2.5 text-center text-xs font-semibold text-gold-700">
          Captain details and emergency numbers
        </Link>
      )}
    </Card>
  );
}

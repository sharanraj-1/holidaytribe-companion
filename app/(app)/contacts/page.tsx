"use client";

import { Copy, MapPin, MessageSquareWarning, Phone } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/common";
import { CaptainCard } from "@/components/trip/captain-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useEmergencyContacts, useTrip } from "@/lib/data/hooks";
import { smsHref, telHref } from "@/lib/utils";
import type { EmergencyContact } from "@/lib/types";

const GROUPS: { kind: EmergencyContact["kind"]; title: string }[] = [
  { kind: "support", title: "Holiday Tribe and insurance" },
  { kind: "captain", title: "Captains" },
  { kind: "local_emergency", title: "Local emergency (Indonesia)" },
  { kind: "hotel", title: "Hotels" },
];

/** Your Captain, hand-off transparency and emergency contacts. All of it is saved offline. */
export default function ContactsPage() {
  const trip = useTrip();
  const contacts = useEmergencyContacts();
  if (!trip || !contacts) return <div className="space-y-3 p-4"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;

  const copy = async (t: string) => {
    try {
      await navigator.clipboard.writeText(t);
      toast.success("Copied");
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Captain and contacts" subtitle="Saved on this phone, so they work with no signal." back="/more" />
      <div className="space-y-5 px-4">
        <CaptainCard />

        <Card className="p-4">
          <p className="mb-1 font-heading text-base font-semibold text-primary">If you have no data</p>
          <p className="text-sm text-muted-foreground">Call the 24x7 line, or send an SMS with your booking ID. An SMS opens a Severity 1 case and pages the duty Captain.</p>
          <div className="mt-3 grid gap-2">
            <Button asChild variant="sos"><a href={telHref(trip.meta.support_phone_24x7)}><Phone /> Call {trip.meta.support_phone_24x7}</a></Button>
            <Button asChild variant="outline"><a href={smsHref(trip.meta.sos_sms_number, `${trip.meta.sos_sms_keyword} ${trip.booking_id}`)}><MessageSquareWarning /> SMS "{trip.meta.sos_sms_keyword} {trip.booking_id}" to {trip.meta.sos_sms_number}</a></Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Prototype: the SMS gateway is mocked. This opens your SMS app pre-filled; no gateway receives it.</p>
        </Card>

        {GROUPS.map((g) => {
          const rows = contacts.filter((c) => c.kind === g.kind);
          if (!rows.length) return null;
          return (
            <section key={g.kind}>
              <h2 className="mb-2 font-heading text-base font-semibold text-primary">{g.title}</h2>
              <Card className="divide-y divide-border/70">
                {rows.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-primary">{c.label}</p>
                      <p className="text-xs text-muted-foreground">{c.phone}{c.note ? ` · ${c.note}` : ""}</p>
                    </div>
                    <Button asChild size="icon" variant="soft" className="shrink-0"><a href={telHref(c.phone)} aria-label={`Call ${c.label}`}><Phone /></a></Button>
                  </div>
                ))}
              </Card>
            </section>
          );
        })}

        <Card className="p-4">
          <p className="mb-2 flex items-center gap-2 font-heading text-base font-semibold text-primary"><MapPin className="size-4 text-teal-ink" aria-hidden /> First hotel address (local script)</p>
          <p className="text-sm">{trip.meta.hotel_address_local}</p>
          <Button variant="soft" size="xs" className="mt-2" onClick={() => copy(trip.meta.hotel_address_local)}><Copy /> Copy</Button>
        </Card>
      </div>
    </div>
  );
}

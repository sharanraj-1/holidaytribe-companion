"use client";

import { useState } from "react";
import { CloudOff, Copy, MapPin, MessageSquareWarning, Phone, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useEmergencyContacts, useTrip } from "@/lib/data/hooks";
import { openCase } from "@/lib/data/actions";
import { errorMessage, smsHref, telHref } from "@/lib/utils";

/**
 * Offline SOS fallback (PRD C2): "Send SMS" with keyword + booking ID, "Call 24x7", plus the
 * cached information a stranded traveller needs. The SMS gateway is mocked in the prototype.
 */
export function OfflineSosPanel({ className }: { className?: string }) {
  const trip = useTrip();
  const contacts = useEmergencyContacts();
  const [smsPrepared, setSmsPrepared] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!trip) return null;
  const body = `${trip.meta.sos_sms_keyword} ${trip.booking_id}`;
  const emergency = (contacts ?? []).filter((c) => c.kind === "local_emergency");

  const prepareSms = async () => {
    if (smsPrepared) return;
    setBusy(true);
    try {
      // Record the SOS locally so it is sent automatically when the connection returns
      await openCase({ severity: 1, title: "SOS by SMS (offline)", description: `Offline SOS. SMS body: ${body}`, source: "sos", channel: "sms" });
      setSmsPrepared(true);
    } catch (e) {
      toast.error(`Could not save the SOS: ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied. Show it to your driver.");
    } catch {
      toast.error("Could not copy. Long-press the text instead.");
    }
  };

  return (
    <div className={className}>
      <div className="mb-4 flex items-start gap-3 rounded-2xl bg-amber-100 dark:bg-amber-500/15 p-4 text-amber-950 dark:text-amber-100">
        <CloudOff className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div className="text-sm">
          <p className="font-semibold">No connection. Use SMS or a call.</p>
          <p>Your trip pack is saved on this phone, so everything below still works.</p>
        </div>
      </div>

      <div className="grid gap-3">
        <Button asChild variant="sos" size="lg" className="h-16 justify-start px-5 text-left">
          <a href={telHref(trip.meta.support_phone_24x7)}>
            <Phone className="!size-6" />
            <span>
              Call 24x7 support
              <span className="block text-xs font-normal opacity-90">{trip.meta.support_phone_24x7}</span>
            </span>
          </a>
        </Button>

        <Button asChild variant="default" size="lg" className="h-16 justify-start px-5 text-left" loading={busy}>
          <a href={smsHref(trip.meta.sos_sms_number, body)} onClick={prepareSms}>
            <MessageSquareWarning className="!size-6" />
            <span>
              Send SOS SMS
              <span className="block text-xs font-normal opacity-90">
                To {trip.meta.sos_sms_number}: {body}
              </span>
            </span>
          </a>
        </Button>
      </div>

      {smsPrepared && (
        <div className="mt-3 rounded-xl border border-border bg-card p-3 text-xs leading-5 text-muted-foreground" role="status">
          <strong className="text-primary">SMS would be sent:</strong> "{body}" to {trip.meta.sos_sms_number}. Prototype: no SMS gateway is connected, so
          this app cannot confirm delivery. If your SMS app opened, send it. The SOS is also saved here and will reach the team when you reconnect.
        </div>
      )}

      <Card className="mt-5 p-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary">
          <MapPin className="size-4 text-teal-ink" aria-hidden /> Show this to a taxi driver
        </p>
        <p className="text-sm">{trip.meta.hotel_address_local}</p>
        <Button variant="soft" size="xs" className="mt-2" onClick={() => copy(trip.meta.hotel_address_local)}>
          <Copy /> Copy address
        </Button>
      </Card>

      {emergency.length > 0 && (
        <Card className="mt-3 p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary">
            <ShieldAlert className="size-4 text-sev-1" aria-hidden /> Local emergency numbers (Indonesia)
          </p>
          <div className="grid grid-cols-2 gap-2">
            {emergency.map((c) => (
              <Button key={c.id} asChild variant="outline" size="sm" className="justify-start">
                <a href={telHref(c.phone)}>
                  <Phone /> {c.phone} <span className="truncate font-normal text-muted-foreground">{c.label.replace("Indonesia emergency (any)", "Any").replace("Police", "Police").replace("Ambulance", "Ambulance")}</span>
                </a>
              </Button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

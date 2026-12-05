"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, MapPinOff, MessageCircleQuestion, Phone, Siren, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/input";
import { OfflineSosPanel } from "./offline-sos-panel";
import { SeverityBadge } from "./severity-badge";
import { triggerSos, type OpenCaseOutcome } from "@/lib/data/actions";
import { useCaptain, useTrip } from "@/lib/data/hooks";
import { SEVERITY } from "@/lib/logic/severity";
import { useIsOnline } from "@/lib/state/stores";
import { errorMessage, telHref } from "@/lib/utils";
import type { Severity } from "@/lib/types";

type Step = "pick" | "sev2" | "done";

/** SOS severity picker (PRD US-C1). Always reachable from the header on every screen. */
export function SosSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter();
  const online = useIsOnline();
  const trip = useTrip();
  const people = useCaptain();
  const [step, setStep] = useState<Step>("pick");
  const [busy, setBusy] = useState<Severity | null>(null);
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState<(OpenCaseOutcome & { hasLocation: boolean; severity: Severity }) | null>(null);

  const reset = () => {
    setStep("pick");
    setText("");
    setOutcome(null);
    setBusy(null);
  };

  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) setTimeout(reset, 250);
  };

  const run = async (severity: Severity, description?: string) => {
    setBusy(severity);
    try {
      const out = await triggerSos(severity, description);
      setOutcome({ ...out, severity });
      setStep("done");
      // On a phone, Sev-1 dials straight away once the case is safely recorded (US-C1)
      if (severity === 1 && trip && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
        window.location.href = telHref(people?.captain?.phone ?? trip.meta.support_phone_24x7);
      }
    } catch (e) {
      toast.error(`Could not open your case: ${errorMessage(e)} Please call ${trip?.meta.support_phone_24x7 ?? "the 24x7 line"}.`);
    } finally {
      setBusy(null);
    }
  };

  const openTracker = () => {
    if (!outcome) return;
    close(false);
    router.push(`/case?id=${outcome.caseId}`);
  };

  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent>
        <SheetTitle className="pr-10">{step === "done" ? "We're on it" : "Get help now"}</SheetTitle>
        <SheetDescription className="mb-4">
          {online ? "Tell us how serious it is. A human owns every case." : "You are offline. Use the options below."}
        </SheetDescription>

        {!online && step !== "done" ? (
          <OfflineSosPanel />
        ) : step === "pick" ? (
          <div className="grid gap-3">
            <button
              onClick={() => run(1)}
              disabled={busy !== null}
              className="group rounded-2xl border-2 border-sev-1 bg-red-50 dark:bg-red-500/10 p-4 text-left transition active:scale-[0.99] disabled:opacity-60"
            >
              <div className="flex items-center justify-between">
                <SeverityBadge severity={1} />
                <Siren className="size-5 text-sev-1" aria-hidden />
              </div>
              <p className="mt-2 font-heading text-lg font-semibold text-primary">{SEVERITY[1].picker}</p>
              <p className="text-sm text-muted-foreground">{busy === 1 ? "Opening your case and finding your location..." : "A human calls within 60 seconds. Your location is attached if you allow it."}</p>
            </button>

            <button
              onClick={() => setStep("sev2")}
              disabled={busy !== null}
              className="rounded-2xl border-2 border-sev-2/60 bg-orange-50 dark:bg-orange-500/10 p-4 text-left transition active:scale-[0.99]"
            >
              <div className="flex items-center justify-between">
                <SeverityBadge severity={2} />
                <TriangleAlert className="size-5 text-sev-2" aria-hidden />
              </div>
              <p className="mt-2 font-heading text-lg font-semibold text-primary">{SEVERITY[2].picker}</p>
              <p className="text-sm text-muted-foreground">Wrong room, shared instead of private, extra charge. A human within 15 minutes.</p>
            </button>

            <button
              onClick={() => {
                close(false);
                router.push("/help");
              }}
              className="rounded-2xl border-2 border-sev-3/60 bg-yellow-50 dark:bg-yellow-500/10 p-4 text-left transition active:scale-[0.99]"
            >
              <div className="flex items-center justify-between">
                <SeverityBadge severity={3} />
                <MessageCircleQuestion className="size-5 text-yellow-700 dark:text-yellow-300" aria-hidden />
              </div>
              <p className="mt-2 font-heading text-lg font-semibold text-primary">{SEVERITY[3].picker}</p>
              <p className="text-sm text-muted-foreground">Ask Avni. She answers from your trip or hands over to your Captain.</p>
            </button>
          </div>
        ) : step === "sev2" ? (
          <div className="space-y-3">
            <SeverityBadge severity={2} long />
            <label htmlFor="sos-text" className="block text-sm font-medium text-primary">
              What happened? One or two lines is enough.
            </label>
            <Textarea
              id="sos-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="For example: we were given a shared van, but our booking says private."
              autoFocus
            />
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setStep("pick")}>
                Back
              </Button>
              <Button variant="default" loading={busy === 2} disabled={text.trim().length < 5} onClick={() => run(2, text)}>
                Send to Captain
              </Button>
            </div>
          </div>
        ) : outcome ? (
          <div className="space-y-4">
            <div className={`rounded-2xl p-4 ${outcome.queued ? "border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 text-amber-950 dark:text-amber-100" : "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"}`} role="status">
              <p className="font-semibold">{outcome.queued ? "Saved on your phone only" : outcome.message}</p>
              {outcome.queued && <p className="mt-1 text-sm">{outcome.message}</p>}
              {!outcome.queued && (
                <p className="mt-1 flex items-center gap-1.5 text-xs">
                  {outcome.hasLocation ? <MapPin className="size-3.5" aria-hidden /> : <MapPinOff className="size-3.5" aria-hidden />}
                  {outcome.hasLocation ? "Your location was attached to the case." : "No location attached (permission off or unavailable)."}
                </p>
              )}
            </div>
            {outcome.severity === 1 && trip && (
              <Button asChild variant="sos" size="lg" className="w-full">
                <a href={telHref(people?.captain?.phone ?? trip.meta.support_phone_24x7)}>
                  <Phone /> Call Captain now
                </a>
              </Button>
            )}
            <Button variant="default" size="lg" className="w-full" onClick={openTracker}>
              Open case tracker <ArrowRight />
            </Button>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

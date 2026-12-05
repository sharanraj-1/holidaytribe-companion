"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BellRing, CloudDownload, Lock, ShieldCheck } from "lucide-react";
import { ImageBackdrop } from "@/components/shared/backdrop";
import { HtLogo } from "@/components/shared/brand";
import { PhoneFrame } from "@/components/shell/app-shell";
import { CaptainCard } from "@/components/trip/captain-card";
import { ErrorNote } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { requestOtp, validateContact, verifyOtp } from "@/lib/auth";
import { DEMO_CONTACT, DEMO_OTP } from "@/lib/config";
import { BALI_IMAGES } from "@/lib/mock/tripData";
import { useTrip } from "@/lib/data/hooks";
import { useBoot, useHydration, useSession } from "@/lib/state/stores";
import { errorMessage } from "@/lib/utils";
import { formatDateRange } from "@/lib/time/dates";

type Step = "contact" | "otp" | "welcome";

export default function LoginPage() {
  const router = useRouter();
  const hydrated = useHydration((s) => s.session);
  const user = useSession((s) => s.user);
  const onboarded = useSession((s) => s.onboarded);
  const signIn = useSession((s) => s.signIn);
  const completeOnboarding = useSession((s) => s.completeOnboarding);
  const ready = useBoot((s) => s.ready);

  const [step, setStep] = useState<Step>("contact");
  const [contact, setContact] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in: skip straight to the right place
  useEffect(() => {
    if (!hydrated) return;
    if (user && onboarded) router.replace("/");
    else if (user && !onboarded) setStep("welcome");
  }, [hydrated, user, onboarded, router]);

  const submitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const v = validateContact(contact);
    if (!v.ok) return setError(v.error);
    setBusy(true);
    try {
      await requestOtp(v.value);
      setContact(v.value);
      setStep("otp");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      signIn(await verifyOtp(contact, code));
      setStep("welcome");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PhoneFrame>
      <div className="relative flex min-h-[44dvh] flex-col justify-end overflow-hidden px-6 pb-10 pt-safe text-white">
        <ImageBackdrop src={BALI_IMAGES.hero} priority overlayClassName="bg-gradient-to-b from-black/60 via-black/30 to-black/75" />
        <div className="absolute left-6 top-6 pt-safe">
          <HtLogo priority className="h-12" />
        </div>
        <h1 className="relative font-heading text-4xl font-semibold leading-[1.1] text-balance">
          {step === "welcome" ? "Welcome aboard, Riya." : "You paid. Now you never have to chase."}
        </h1>
        <p className="relative mt-3 max-w-sm text-sm leading-6 text-white/85">
          {step === "welcome"
            ? "Someone owns your trip from today. Here is who, and what happens next."
            : "Every promise visible, every issue tracked, one named human accountable. Works even when your data does not."}
        </p>
      </div>

      <div className="-mt-5 flex-1 rounded-t-3xl bg-background px-6 pb-10 pt-8">
        {step === "contact" && (
          <form onSubmit={submitContact} className="space-y-4" noValidate>
            <div>
              <label htmlFor="contact" className="mb-1.5 block text-sm font-semibold text-primary">
                Email or mobile number
              </label>
              <Input
                id="contact"
                inputMode="email"
                autoComplete="username"
                placeholder="you@example.com or +91 98765 43210"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "contact-error" : undefined}
              />
            </div>
            {error && <ErrorNote message={error} />}
            <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy}>
              Send me a code <ArrowRight />
            </Button>
            <button type="button" onClick={() => setContact(DEMO_CONTACT.email)} className="w-full text-center text-sm font-semibold text-teal-ink">
              Use the demo traveller (Riya Sharma)
            </button>
            <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />
              Prototype sign-in: no email or SMS is sent. Any valid email or mobile works, and the code is {DEMO_OTP}.
            </p>
          </form>
        )}

        {step === "otp" && (
          <form onSubmit={submitOtp} className="space-y-4" noValidate>
            <div>
              <label htmlFor="otp" className="mb-1.5 block text-sm font-semibold text-primary">
                Enter the 6-digit code
              </label>
              <Input
                id="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="text-center font-heading text-2xl tracking-[0.5em]"
                autoFocus
              />
              <p className="mt-2 text-xs text-muted-foreground">
                Sent to {contact} (prototype: demo code <strong>{DEMO_OTP}</strong>)
              </p>
            </div>
            {error && <ErrorNote message={error} />}
            <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy} disabled={code.length < 6}>
              Verify and continue
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => { setStep("contact"); setError(null); setCode(""); }}>
              Use a different email or number
            </Button>
          </form>
        )}

        {step === "welcome" && <Welcome ready={ready} onContinue={() => { completeOnboarding(); router.replace("/"); }} />}
      </div>
    </PhoneFrame>
  );
}

function Welcome({ ready, onContinue }: { ready: boolean; onContinue: () => void }) {
  const trip = useTrip();
  if (!ready || !trip) {
    return (
      <div className="space-y-3" role="status" aria-label="Loading your trip">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  const next = [
    { icon: Lock, title: "Review your Promise Lock", body: "Check every inclusion matches what you were sold." },
    { icon: CloudDownload, title: "Offline trip pack", body: "Downloads automatically 24 hours before you fly, and you can get it now." },
    { icon: BellRing, title: "Water sports voucher", body: "Your Captain is chasing the supplier. You will see it appear in Vouchers." },
  ];
  return (
    <div className="space-y-5">
      <div>
        <p className="font-heading text-xl font-semibold text-primary">{trip.title}</p>
        <p className="text-sm text-muted-foreground">
          {trip.destination} · {formatDateRange(trip.start_date, trip.end_date)} · {trip.traveller_count} travellers
        </p>
      </div>
      <CaptainCard />
      <div>
        <p className="mb-2 font-heading text-lg font-semibold text-primary">What happens next</p>
        <ul className="space-y-2">
          {next.map((n) => (
            <li key={n.title} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card p-3.5 transition hover:border-teal-ink/40">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal-wash text-teal-ink">
                <n.icon className="size-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-primary">{n.title}</p>
                <p className="text-xs leading-5 text-muted-foreground">{n.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <Button size="lg" variant="accent" className="w-full" onClick={onContinue}>
        Go to my trip <ArrowRight />
      </Button>
    </div>
  );
}

import Link from "next/link";
import { Gift, Sparkles } from "lucide-react";
import { HtLogo } from "@/components/shared/brand";
import { PhoneFrame } from "@/components/shell/app-shell";

/** Referral landing page (PRD US-D2). Demo only: no booking or attribution pipeline behind it. */
export default function ReferralLanding({ params }: { params: { code: string } }) {
  return (
    <PhoneFrame>
      <div className="hero-pattern flex flex-1 flex-col justify-end px-6 pb-12 pt-20 text-white">
        <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-white/10 text-gold ring-1 ring-white/20"><Gift className="size-7" aria-hidden /></span>
        <HtLogo className="h-10 self-start" />
        <h1 className="mt-4 font-heading text-4xl font-semibold leading-[1.1] text-balance">Riya thinks you will love travelling with Captain Aastha&apos;s crew.</h1>
        <p className="mt-4 text-base leading-7 text-white/80">
          Use this invite for <strong className="text-gold">INR 5,000 off</strong> your first trip. Every trip comes with a named Captain, a locked-in list of what you paid for, and help that never makes you chase.
        </p>
        <p className="mt-4 inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-sm tracking-wider"><Sparkles className="size-4 text-gold" aria-hidden />{decodeURIComponent(params.code)}</p>
        <Link href="/login" className="mt-8 inline-flex h-14 items-center justify-center rounded-xl bg-gold px-6 text-base font-semibold text-ink">
          See how it works
        </Link>
        <p className="mt-4 text-xs text-white/60">Prototype page: the discount is illustrative and nothing is booked or tracked from here.</p>
      </div>
    </PhoneFrame>
  );
}

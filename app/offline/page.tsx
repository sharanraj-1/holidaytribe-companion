import Link from "next/link";
import { HtLogo } from "@/components/shared/brand";

export const metadata = { title: "Offline | Holiday Tribe Companion" };

/** Service-worker document fallback. Static on purpose: it must render with no JavaScript data. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col justify-center gap-5 bg-background px-6 py-10">
      <div className="flex w-fit rounded-2xl bg-ink px-4 py-3">
        <HtLogo className="h-9" />
      </div>
      <h1 className="font-heading text-3xl font-semibold text-primary">You are offline</h1>
      <p className="text-base leading-7 text-muted-foreground">
        This screen was not saved on your phone yet. Your trip pack (day cards, vouchers, contacts) is still available from the home screen once you have opened it online.
      </p>
      <div className="rounded-2xl border border-border bg-card p-4 text-sm">
        <p className="font-semibold text-primary">Need help right now?</p>
        <p className="mt-1 text-muted-foreground">Call the 24x7 line printed on every day card, or SMS "SOS" with your booking ID to the SOS short number.</p>
      </div>
      <Link href="/" className="inline-flex h-12 items-center justify-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground">
        Open my trip
      </Link>
    </main>
  );
}

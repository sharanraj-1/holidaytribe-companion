"use client";

import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Copy, Gift, Link2, MessageCircle, Share2, Users } from "lucide-react";
import { toast } from "sonner";
import { ErrorNote, PageHeader } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { createFamilyLink, ensureReferral } from "@/lib/data/actions";
import { useTrip } from "@/lib/data/hooks";
import { getDb } from "@/lib/offline/db";
import { useIsOnline } from "@/lib/state/stores";
import { formatDateTime } from "@/lib/time/dates";
import { errorMessage } from "@/lib/utils";

async function shareOrCopy(title: string, text: string, url: string) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied. Paste it into your family WhatsApp group.");
  } catch {
    toast.error("Could not copy. Long-press the link to copy it.");
  }
}

/** Family share link (read-only, no login) and a simple referral link credited to the Captain. */
export default function SharePage() {
  const trip = useTrip();
  const online = useIsOnline();
  const family = useLiveQuery(async () => (await getDb().kv.get("family_link"))?.value as { url: string; expiresAt: string } | undefined, [], null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [referral, setReferral] = useState<{ code: string; url: string } | null>(null);

  useEffect(() => {
    ensureReferral().then(setReferral).catch((e) => setError(errorMessage(e)));
  }, []);

  if (!trip || family === null) return <div className="space-y-3 p-4"><Skeleton className="h-40" /><Skeleton className="h-40" /></div>;

  const makeLink = async () => {
    setBusy(true);
    setError(null);
    try {
      await createFamilyLink();
      toast.success("Family link created.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy. Long-press the link to copy it.");
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Share" subtitle="Keep family in the loop. Spread the word." back="/more" />
      <div className="space-y-5 px-4">
        <Card className="p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-teal-wash text-teal-ink"><Users className="size-5" aria-hidden /></span>
            <div>
              <p className="font-heading text-lg font-semibold text-primary">Share with family</p>
              <p className="text-sm text-muted-foreground">A read-only view of your day cards, vouchers, Captain and emergency numbers. No login or app needed. They cannot edit, rate or trigger SOS.</p>
            </div>
          </div>
          {family ? (
            <div className="mt-4 space-y-2">
              <p className="break-all rounded-xl bg-secondary p-3 text-xs text-primary">{family.url}</p>
              <p className="text-xs text-muted-foreground">Expires {formatDateTime(family.expiresAt)} (7 days).</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => copy(family.url)}><Copy /> Copy</Button>
                <Button variant="default" onClick={() => shareOrCopy("Our Bali trip", `Follow our ${trip.title} trip, read-only:`, family.url)}><MessageCircle /> WhatsApp</Button>
              </div>
              <Button variant="ghost" size="sm" className="w-full" onClick={makeLink} disabled={!online} loading={busy}>Create a new link</Button>
            </div>
          ) : (
            <Button className="mt-4 w-full" size="lg" onClick={makeLink} loading={busy} disabled={!online}>{online ? "Create family link" : "Connect to create a link"}</Button>
          )}
          <p className="mt-3 text-xs text-muted-foreground">Prototype: the shared page shows the original seeded trip, so edits made in this app do not appear there.</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold-100 text-gold-700"><Gift className="size-5" aria-hidden /></span>
            <div>
              <p className="font-heading text-lg font-semibold text-primary">Share with friends</p>
              <p className="text-sm text-muted-foreground">Friends get INR 5,000 off their first trip. Your Captain gets the credit, and so do you.</p>
            </div>
          </div>
          {referral ? (
            <div className="mt-4 space-y-2">
              <p className="rounded-xl bg-secondary p-3 text-center font-mono text-sm font-semibold tracking-wider text-primary">{referral.code}</p>
              <p className="break-all text-xs text-muted-foreground">{referral.url}</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => copy(referral.url)}><Link2 /> Copy link</Button>
                <Button variant="gold" onClick={() => shareOrCopy("Travel with Holiday Tribe", "Get INR 5,000 off your first trip with my Captain's crew:", referral.url)}><Share2 /> Share</Button>
              </div>
            </div>
          ) : (
            <Skeleton className="mt-4 h-24" />
          )}
          <p className="mt-3 text-xs text-muted-foreground">Prototype: the link opens a demo landing page. No tracking or conversion pipeline exists yet, so referrals are not counted.</p>
        </Card>

        {error && <ErrorNote message={error} />}
      </div>
    </div>
  );
}

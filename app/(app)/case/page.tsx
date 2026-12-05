"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MapPin, MessageCircle, Phone, ShieldQuestion, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { CaseTracker } from "@/components/support/case-tracker";
import { SeverityBadge } from "@/components/support/severity-badge";
import { SlaTimer } from "@/components/support/sla-timer";
import { EmptyState, PageHeader } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { addCaseEvent } from "@/lib/data/caseStore";
import { useCase, useCaseEvents, useCases, useTrip, useUsers } from "@/lib/data/hooks";
import { getDb } from "@/lib/offline/db";
import { useIsOnline } from "@/lib/state/stores";
import { formatDateTime } from "@/lib/time/dates";
import { errorMessage, nowIso, telHref } from "@/lib/utils";

export default function CasePage() {
  return (
    <Suspense fallback={<div className="p-4"><Skeleton className="h-64" /></div>}>
      <CaseView />
    </Suspense>
  );
}

function CaseView() {
  const id = useSearchParams().get("id");
  const c = useCase(id);
  const events = useCaseEvents(id);
  const cases = useCases();
  const users = useUsers();
  const trip = useTrip();
  const online = useIsOnline();
  const [rating, setRating] = useState(false);

  if (!id) {
    return (
      <div className="pb-6">
        <PageHeader title="Your cases" back="/help" subtitle="Every issue gets a tracker with a named owner." />
        <div className="space-y-2 px-4">
          {cases === null ? <Skeleton className="h-20" /> : cases.length === 0 ? (
            <EmptyState icon={ShieldQuestion} title="No cases yet" body="If something goes wrong, tap SOS or tell Avni. You will see exactly who is working on it." />
          ) : (
            cases.map((x) => (
              <Link key={x.id} href={`/case?id=${x.id}`} className="block">
                <Card className="p-4">
                  <div className="flex items-center justify-between">
                    <SeverityBadge severity={x.severity} />
                    <span className="text-xs text-muted-foreground">{formatDateTime(x.created_at)}</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-primary">{x.title}</p>
                  <p className="text-xs capitalize text-muted-foreground">{x.status.replace("_", " ")}</p>
                </Card>
              </Link>
            ))
          )}
        </div>
      </div>
    );
  }

  if (c === null || events === null || !trip) return <div className="space-y-3 p-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  if (!c) {
    return (
      <div className="p-4">
        <PageHeader title="Case not found" back="/help" />
        <EmptyState icon={ShieldQuestion} title="We could not find that case" body="It may belong to another trip." action={<Button asChild><Link href="/help">Back to Avni</Link></Button>} />
      </div>
    );
  }

  const owner = c.owner_id && users ? users[c.owner_id] : undefined;
  const resolved = c.status === "resolved" || c.status === "closed";

  const rate = async (thumb: "up" | "down") => {
    setRating(true);
    try {
      await getDb().cases.update(c.id, { traveller_thumb: thumb, traveller_rating: thumb === "up" ? 5 : 2, updated_at: nowIso() });
      await addCaseEvent(c.id, {
        event_type: "traveller_feedback",
        description: thumb === "up" ? "You said the resolution was good." : "You said the resolution was not good. The Captain will follow up.",
        created_at: nowIso(),
      });
      toast.success("Thank you. Your Captain can see this.");
    } catch (e) {
      toast.error(`Could not save your rating: ${errorMessage(e)}`);
    } finally {
      setRating(false);
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Case tracker" back="/help" subtitle={`Opened ${formatDateTime(c.created_at)}`} />
      <div className="space-y-4 px-4">
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2">
            <SeverityBadge severity={c.severity} long />
            <span className="text-xs font-semibold capitalize text-muted-foreground">{c.channel === "sms" ? "By SMS" : c.source === "feedback" ? "From your feedback" : "In app"}</span>
          </div>
          <p className="mt-2 font-heading text-lg font-semibold leading-snug text-primary">{c.title}</p>
          {c.description && c.description !== c.title && <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>Owner: <strong className="text-primary">{owner ? `${owner.full_name} (${owner.title ?? owner.role})` : c.synced ? "Captain Aastha" : "Not assigned yet"}</strong></span>
            {c.location_lat !== undefined && (
              <span className="flex items-center gap-1"><MapPin className="size-3.5" aria-hidden /> Location attached</span>
            )}
          </div>
        </Card>

        <SlaTimer c={c} />

        {!resolved && (
          <div className="grid grid-cols-2 gap-2">
            <Button asChild variant="default"><a href={telHref(owner?.phone ?? trip.meta.support_phone_24x7)}><Phone /> Call {owner ? owner.full_name.split(" ")[0] : "support"}</a></Button>
            <Button asChild variant="soft"><Link href="/help"><MessageCircle /> Chat</Link></Button>
          </div>
        )}

        <Card className="p-4">
          <h2 className="mb-4 font-heading text-lg font-semibold text-primary">We're on it</h2>
          <CaseTracker c={c} events={events} />
        </Card>

        {resolved && !c.traveller_thumb && (
          <Card className="p-4 text-center">
            <p className="font-heading text-lg font-semibold text-primary">Was this resolved well?</p>
            <p className="text-sm text-muted-foreground">One tap. It goes to your Captain.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="soft" size="lg" onClick={() => rate("up")} disabled={rating || !online}><ThumbsUp className="!size-5 text-emerald-600 dark:text-emerald-400" /> Yes</Button>
              <Button variant="soft" size="lg" onClick={() => rate("down")} disabled={rating || !online}><ThumbsDown className="!size-5 text-sev-1" /> Not really</Button>
            </div>
            {!online && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Offline. You can rate once you are back online.</p>}
          </Card>
        )}
        {resolved && c.traveller_thumb && <p className="text-center text-sm text-muted-foreground">You rated this {c.traveller_thumb === "up" ? "good" : "not good"}. Thank you.</p>}
      </div>
    </div>
  );
}

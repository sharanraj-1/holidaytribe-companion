"use client";

import Link from "next/link";
import { useMemo } from "react";
import { CloudDownload, History, Lock, MessageSquareHeart, PencilLine, ShieldAlert, UserRoundCheck } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/shared/common";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAllCaseEvents, useCases, useEditRequests, useFeedbackList, useInclusions, useTrip } from "@/lib/data/hooks";
import { formatDateTime } from "@/lib/time/dates";
import { formatInr } from "@/lib/utils";
import type { TripTimelineEntry } from "@/lib/types";

const ICON: Record<TripTimelineEntry["kind"], React.ComponentType<{ className?: string }>> = {
  case: ShieldAlert,
  edit: PencilLine,
  feedback: MessageSquareHeart,
  handoff: UserRoundCheck,
  promise: Lock,
  system: CloudDownload,
};

/** Trip timeline: every accepted change, case and decision is written here with a timestamp (PRD B2). */
export default function TimelinePage() {
  const trip = useTrip();
  const cases = useCases();
  const events = useAllCaseEvents();
  const edits = useEditRequests();
  const feedback = useFeedbackList();
  const inclusions = useInclusions();

  const entries = useMemo<TripTimelineEntry[] | null>(() => {
    if (!trip || !cases || !events || !edits || !feedback || !inclusions) return null;
    const out: TripTimelineEntry[] = [];
    for (const c of cases) {
      out.push({ id: `c-${c.id}`, at: c.created_at, kind: "case", title: `Case opened (Sev ${c.severity}): ${c.title}`, href: `/case?id=${c.id}` });
    }
    for (const e of events) {
      if (e.event_type === "escalated" || e.event_type === "resolved") {
        out.push({ id: `e-${e.id}`, at: e.created_at, kind: e.event_type === "escalated" ? "handoff" : "case", title: e.description, href: `/case?id=${e.case_id}` });
      }
    }
    for (const r of edits) {
      const q = r.quote;
      out.push({ id: `r-${r.id}`, at: r.created_at, kind: "edit", title: `Change requested: ${q?.title ?? r.description}`, href: "/edit" });
      if (r.accepted_at) out.push({ id: `ra-${r.id}`, at: r.accepted_at, kind: "edit", title: `You confirmed: ${q?.title ?? r.description}${q ? ` (${formatInr(q.difference_inr, { sign: true })})` : ""}`, href: "/edit" });
      if (r.applied_at) out.push({ id: `rp-${r.id}`, at: r.applied_at, kind: "edit", title: `Applied by ${r.decided_by ?? "your Captain"}: ${q?.title ?? r.description}. Promise Lock updated.`, href: "/promise-lock" });
      if (r.status === "rejected") out.push({ id: `rj-${r.id}`, at: r.updated_at, kind: "edit", title: `Not applied: ${r.decline_reason ?? q?.title ?? r.description}`, href: "/edit" });
    }
    for (const f of feedback) {
      out.push({ id: `f-${f.id}`, at: f.created_at, kind: "feedback", title: `You rated "${f.item_title}" ${f.rating === "up" ? "thumbs up" : "thumbs down"}`, href: f.triggered_case_id ? `/case?id=${f.triggered_case_id}` : undefined });
    }
    const confirmedAt = inclusions.map((i) => i.confirmed_at).filter(Boolean).sort().at(-1);
    if (confirmedAt) out.push({ id: "promise", at: confirmedAt, kind: "promise", title: "You confirmed your Promise Lock matches what you were sold", href: "/promise-lock" });
    if (trip.trip_pack_ready_at) out.push({ id: "pack", at: trip.trip_pack_ready_at, kind: "system", title: "Offline trip pack saved on this phone" });
    return out.sort((a, b) => b.at.localeCompare(a.at));
  }, [trip, cases, events, edits, feedback, inclusions]);

  if (!entries) return <div className="space-y-3 p-4"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>;

  return (
    <div className="pb-6">
      <PageHeader title="Trip timeline" subtitle="A written record of every change and decision." back="/more" />
      <div className="px-4">
        {entries.length === 0 ? (
          <EmptyState icon={History} title="Nothing yet" body="Changes, cases and your ratings will be recorded here with a timestamp." />
        ) : (
          <ol className="space-y-3">
            {entries.map((e) => {
              const Icon = ICON[e.kind];
              const inner = (
                <Card className="flex items-start gap-3 p-3.5">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-teal-ink"><Icon className="size-4" aria-hidden /></span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-5 text-primary">{e.title}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(e.at)}</p>
                  </div>
                </Card>
              );
              return <li key={e.id}>{e.href ? <Link href={e.href} className="block">{inner}</Link> : inner}</li>;
            })}
          </ol>
        )}
      </div>
    </div>
  );
}

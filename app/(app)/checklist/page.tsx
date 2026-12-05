"use client";

import Link from "next/link";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronDown, CircleAlert, CircleDashed, Clock } from "lucide-react";
import { PageHeader } from "@/components/shared/common";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useInclusions, useReadiness, useTrip, useTripClock } from "@/lib/data/hooks";
import { getDb } from "@/lib/offline/db";
import { computeReadiness, type Tone } from "@/lib/logic/trip";
import { cn } from "@/lib/utils";
import type { ReadinessItem } from "@/lib/types";

const TONE: Record<Tone, { dot: string; label: string; text: string }> = {
  green: { dot: "bg-emerald-500", label: "Confirmed", text: "text-emerald-700 dark:text-emerald-300" },
  amber: { dot: "bg-amber-400", label: "In progress", text: "text-amber-700 dark:text-amber-300" },
  red: { dot: "bg-sev-1", label: "Needs attention", text: "text-sev-1" },
};

function ItemIcon({ status }: { status: ReadinessItem["status"] }) {
  if (status === "ready") return <Check className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden />;
  if (status === "issue") return <CircleAlert className="size-4 text-sev-1" aria-hidden />;
  if (status === "in_progress") return <Clock className="size-4 text-amber-600 dark:text-amber-400" aria-hidden />;
  return <CircleDashed className="size-4 text-muted-foreground" aria-hidden />;
}

/** Readiness Checklist: ops-side readiness by category, plus the traveller's own pre-departure to-dos. */
export default function ChecklistPage() {
  const items = useReadiness();
  const trip = useTrip();
  const inclusions = useInclusions();
  const clock = useTripClock();
  const [open, setOpen] = useState<string | null>("activities");
  const manual = useLiveQuery(async () => ((await getDb().kv.get("todos"))?.value as Record<string, boolean> | undefined) ?? {}, [], null);
  const family = useLiveQuery(async () => (await getDb().kv.get("family_link"))?.value, [], null);

  if (!items || !trip || !inclusions || manual === null || !clock) return <div className="space-y-3 p-4"><Skeleton className="h-28" /><Skeleton className="h-64" /></div>;

  const r = computeReadiness(items);
  const setManual = async (key: string, v: boolean) => getDb().kv.put({ key: "todos", value: { ...manual, [key]: v } });

  const active = inclusions.filter((i) => !i.details.cancelled);
  const todos = [
    { key: "promise", label: "Check your Promise Lock matches what you were sold", done: active.length > 0 && active.every((i) => i.traveller_confirmed === true), auto: true, href: "/promise-lock" },
    { key: "pack", label: "Download your offline trip pack", done: trip.trip_pack_ready, auto: true, href: "/" },
    { key: "family", label: "Share your trip with family", done: Boolean(family), auto: true, href: "/share" },
    { key: "passport", label: "Passports valid for 6+ months with 2 blank pages", done: Boolean(manual.passport), auto: false },
    { key: "sim", label: "Sort out mobile data or an eSIM for Bali", done: Boolean(manual.sim), auto: false },
    { key: "number", label: "Save the 24x7 number in your phone", done: Boolean(manual.number), auto: false },
  ];
  const todoDone = todos.filter((t) => t.done).length;

  return (
    <div className="pb-6">
      <PageHeader title="Readiness checklist" subtitle={clock.phase === "before" ? `${clock.daysToDeparture} days to go. Aim for 100% by T-72 hours.` : "Everything we track for your trip."} back="/more" />
      <div className="space-y-5 px-4">
        <Card className="p-4">
          <div className="flex items-baseline justify-between">
            <p className="font-heading text-lg font-semibold text-primary">Trip readiness</p>
            <p className="tabular font-heading text-3xl font-semibold text-primary">{r.percent}%</p>
          </div>
          <Progress value={r.percent} className="mt-2 bg-muted" label="Trip readiness" />
          <p className="mt-2 text-xs text-muted-foreground">{r.ready} of {r.total} items confirmed. If you are below 100% at T-72 hours, your Captain is flagged automatically.</p>
        </Card>

        <section>
          <h2 className="mb-2 font-heading text-lg font-semibold text-primary">By category</h2>
          <ul className="space-y-2">
            {r.categories.map((c) => {
              const isOpen = open === c.id;
              return (
                <li key={c.id}>
                  <Card className="overflow-hidden">
                    <button className="flex w-full items-center gap-3 p-4 text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : c.id)}>
                      <span className={cn("size-3 shrink-0 rounded-full", TONE[c.tone].dot)} aria-hidden />
                      <span className="flex-1">
                        <span className="block text-sm font-semibold text-primary">{c.label}</span>
                        <span className={cn("block text-xs", TONE[c.tone].text)}>{TONE[c.tone].label} · {c.ready}/{c.total}</span>
                      </span>
                      <ChevronDown className={cn("size-4 text-muted-foreground transition", isOpen && "rotate-180")} aria-hidden />
                    </button>
                    {isOpen && (
                      <ul className="space-y-3 border-t border-border/70 bg-secondary/40 p-4">
                        {c.items.map((i) => (
                          <li key={i.id} className="flex items-start gap-2.5 text-sm">
                            <span className="mt-0.5"><ItemIcon status={i.status} /></span>
                            <span>
                              <span className={i.status === "ready" ? "text-primary" : "font-semibold text-primary"}>{i.label}</span>
                              {i.note && <span className="block text-xs text-muted-foreground">{i.note}</span>}
                              {i.status === "in_progress" && <Link href="/vouchers" className="text-xs font-semibold text-teal-ink">See vouchers</Link>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <div className="mb-2 flex items-end justify-between">
            <h2 className="font-heading text-lg font-semibold text-primary">Your to-dos</h2>
            <span className="text-xs text-muted-foreground">{todoDone}/{todos.length} done</span>
          </div>
          <Card className="divide-y divide-border/70">
            {todos.map((t) => (
              <div key={t.key} className="flex items-start gap-3 p-4">
                {t.auto ? (
                  <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border-2", t.done ? "border-teal-ink bg-teal text-ink" : "border-border")} aria-hidden>
                    {t.done && <Check className="size-3.5" />}
                  </span>
                ) : (
                  <input id={`todo-${t.key}`} type="checkbox" checked={t.done} onChange={(e) => setManual(t.key, e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-teal-deep dark:accent-teal" />
                )}
                <label htmlFor={t.auto ? undefined : `todo-${t.key}`} className="flex-1 text-sm">
                  <span className={t.done ? "text-muted-foreground line-through" : "text-primary"}>{t.label}</span>
                  {t.auto && t.href && !t.done && <Link href={t.href} className="ml-2 text-xs font-semibold text-teal-ink">Do it</Link>}
                </label>
              </div>
            ))}
          </Card>
        </section>
      </div>
    </div>
  );
}

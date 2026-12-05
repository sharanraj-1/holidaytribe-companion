"use client";

import Link from "next/link";
import { useState } from "react";
import { BedDouble, Car, Check, CloudOff, FileBadge, Footprints, Lock, Plane, Umbrella, Utensils, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { ErrorNote, PageHeader } from "@/components/shared/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { confirmPromiseLock } from "@/lib/data/actions";
import { useInclusions } from "@/lib/data/hooks";
import { formatDateTime } from "@/lib/time/dates";
import { errorMessage } from "@/lib/utils";
import type { Inclusion, InclusionCategory } from "@/lib/types";

const ICON: Record<InclusionCategory, React.ComponentType<{ className?: string }>> = {
  accommodation: BedDouble,
  transfer: Car,
  activity: Footprints,
  meal: Utensils,
  flight: Plane,
  visa: FileBadge,
  insurance: Umbrella,
  guide: Sparkles,
  other: Sparkles,
};

/** Promise Lock (PRD US-A2): every inclusion, by day, with "Matches" / "Something is missing". */
export default function PromiseLockPage() {
  const inclusions = useInclusions();
  const [missingOpen, setMissingOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"matches" | "missing" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missingResult, setMissingResult] = useState<{ synced: boolean; caseId?: string } | null>(null);

  if (!inclusions) return <div className="space-y-3 p-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;

  const live = inclusions.filter((i) => !i.details.cancelled);
  const confirmed = live.filter((i) => i.traveller_confirmed === true).length;
  const allConfirmed = live.length > 0 && confirmed === live.length;
  const lastConfirmed = live.map((i) => i.confirmed_at).filter(Boolean).sort().at(-1);

  const groups = new Map<string, Inclusion[]>();
  for (const i of inclusions) groups.set(i.day_number ? `Day ${i.day_number}` : "Whole trip", [...(groups.get(i.day_number ? `Day ${i.day_number}` : "Whole trip") ?? []), i]);

  const matches = async () => {
    setBusy("matches");
    setError(null);
    try {
      const r = await confirmPromiseLock("matches");
      if (r.synced) toast.success("Confirmed. Your Captain can see that everything matches.");
      else toast.warning("Saved on your phone. It will reach your Captain when you are back online.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const missing = async () => {
    setBusy("missing");
    setError(null);
    try {
      setMissingResult(await confirmPromiseLock("missing", note.trim()));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="pb-8">
      <PageHeader title="Promise Lock" subtitle="Everything you were sold, locked in writing." back="/more" />
      <div className="space-y-5 px-4">
        <Card className={allConfirmed ? "border-teal-ink/30 bg-teal-wash p-4" : "p-4"}>
          <div className="flex items-center gap-3">
            <span className={`flex size-11 items-center justify-center rounded-full ${allConfirmed ? "bg-teal text-ink shadow-glow" : "bg-gold-100 text-gold-700"}`}><Lock className="size-5" aria-hidden /></span>
            <div>
              <p className="font-heading text-lg font-semibold text-primary">{allConfirmed ? "You confirmed it all matches" : "Check it matches what you were sold"}</p>
              <p className="text-xs text-muted-foreground">{allConfirmed && lastConfirmed ? `Confirmed ${formatDateTime(lastConfirmed)}` : `${confirmed} of ${live.length} inclusions confirmed. Read-only: only Holiday Tribe can change it.`}</p>
            </div>
          </div>
        </Card>

        {Array.from(groups.entries()).map(([group, rows]) => (
          <section key={group}>
            <h2 className="mb-2 font-heading text-base font-semibold text-primary">{group}</h2>
            <Card className="divide-y divide-border/70">
              {rows.map((i) => {
                const Icon = ICON[i.category];
                const cancelled = Boolean(i.details.cancelled);
                const d = i.details;
                return (
                  <div key={i.id} className="flex items-start gap-3 p-3.5">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-teal-ink"><Icon className="size-[18px]" aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold ${cancelled ? "text-muted-foreground line-through" : "text-primary"}`}>{i.description}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {d.private_or_shared && <Badge variant={d.private_or_shared === "private" ? "success" : "warning"}>{d.private_or_shared === "private" ? "Private" : "Shared"}</Badge>}
                        {d.meal_plan && <Badge variant="muted">{d.meal_plan}{d.veg ? ", veg" : ""}{d.jain ? ", Jain" : ""}</Badge>}
                        {d.guide_language && <Badge variant="muted">{String(d.guide_language)} guide</Badge>}
                        {d.room_type && <Badge variant="muted">{String(d.room_type)}</Badge>}
                        {(d.version ?? 1) > 1 && <Badge variant="gold">Updated after your change</Badge>}
                        {i.traveller_confirmed === true && !cancelled && <Badge variant="info"><Check className="size-3" />You confirmed</Badge>}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">Source: {d.source ?? "your booking confirmation"}</p>
                    </div>
                  </div>
                );
              })}
            </Card>
          </section>
        ))}

        {error && <ErrorNote message={error} />}

        <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-20 grid gap-2 rounded-2xl bg-background/95 py-3 backdrop-blur">
          <Button size="lg" variant="accent" onClick={matches} loading={busy === "matches"} disabled={busy !== null || allConfirmed}>
            <Check /> {allConfirmed ? "Confirmed: matches what I was sold" : "Matches what I was sold"}
          </Button>
          <Button size="lg" variant="outline" onClick={() => { setMissingOpen(true); setMissingResult(null); }} disabled={busy !== null}>Something is missing</Button>
        </div>
      </div>

      <Sheet open={missingOpen} onOpenChange={setMissingOpen}>
        <SheetContent>
          <SheetTitle className="pr-10">Something is missing</SheetTitle>
          <SheetDescription className="mb-3">Tell us what you were promised that is not on this list. It goes to Captain Aastha as a ticket before you travel.</SheetDescription>
          {missingResult ? (
            <div className="space-y-3">
              <div className={`rounded-2xl p-4 text-sm ${missingResult.synced ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-950 dark:text-emerald-100" : "border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 text-amber-950 dark:text-amber-100"}`} role="status">
                {missingResult.synced ? (
                  <p><strong>Ticket opened.</strong> Captain Aastha will reply within 4 hours and update the Promise Lock if something was missed.</p>
                ) : (
                  <p className="flex items-start gap-2"><CloudOff className="mt-0.5 size-4 shrink-0" aria-hidden /><span><strong>Saved on your phone only.</strong> It has not reached your Captain yet and will send when you are back online.</span></p>
                )}
              </div>
              {missingResult.caseId && <Button asChild className="w-full"><Link href={`/case?id=${missingResult.caseId}`}>Open the ticket</Link></Button>}
            </div>
          ) : (
            <div className="space-y-3">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: the sales call said airport pickup is included for the return too." autoFocus />
              {error && <ErrorNote message={error} />}
              <Button size="lg" className="w-full" onClick={missing} loading={busy === "missing"} disabled={note.trim().length < 8}>Send to my Captain</Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

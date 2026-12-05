"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlarmClockOff,
  CloudOff,
  FastForward,
  FlaskConical,
  RotateCcw,
  ShieldAlert,
  Syringe,
  Timer,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { SeverityBadge } from "@/components/support/severity-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { resetDemoData } from "@/lib/data/bootstrap";
import { expirePriceHolds, INJECT_PRESETS, injectCase, jumpClockTo, makeCaptainUnresponsive, warpCases, warpClockMinutes } from "@/lib/data/demoActions";
import { useCases, useTrip, useTripClock } from "@/lib/data/hooks";
import { useDemo, useIsOnline } from "@/lib/state/stores";
import { PHASE_INFO, type DemoPhase } from "@/lib/time/demoClock";
import { formatDay, formatHm } from "@/lib/time/dates";
import { cn, errorMessage } from "@/lib/utils";
import type { Severity, SimMode } from "@/lib/types";

const MODES: { id: SimMode; label: string; hint: string }[] = [
  { id: "normal", label: "Auto: Captain responds", hint: "Captain acknowledges within seconds and works the case to resolution." },
  { id: "captain_unreachable", label: "Auto: Captain unreachable", hint: "Captain misses the 60 second SLA, so the case auto-escalates to the duty manager, who responds." },
  { id: "nobody_answers", label: "Auto: nobody answers", hint: "Full chain: duty manager misses 5 minutes, so it escalates to the senior lead, who responds." },
  { id: "manual", label: "Manual: use Captain Console", hint: "Nobody responds on their own. You drive every case from /captain." },
];

function Toggle({ on, onChange, label, hint, icon: Icon }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className={cn("flex w-full items-center gap-4 rounded-2xl border-2 p-4 text-left transition", on ? "border-amber-400 dark:border-amber-500/50 bg-amber-50 dark:bg-amber-500/10" : "border-border bg-card")}>
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", on ? "bg-amber-400 text-ink" : "bg-secondary text-teal-ink")}><Icon className="size-5" aria-hidden /></span>
      <span className="flex-1">
        <span className="block font-semibold text-primary">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition", on ? "bg-amber-500" : "bg-muted-foreground/30")} aria-hidden>
        <span className={cn("absolute top-1 size-5 rounded-full bg-white shadow transition-all", on ? "left-6" : "left-1")} />
      </span>
    </button>
  );
}

export default function DemoPanel() {
  const forcedOffline = useDemo((s) => s.forcedOffline);
  const setForcedOffline = useDemo((s) => s.setForcedOffline);
  const phase = useDemo((s) => s.phase);
  const setPhase = useDemo((s) => s.setPhase);
  const simMode = useDemo((s) => s.simMode);
  const setSimMode = useDemo((s) => s.setSimMode);
  const online = useIsOnline();
  const trip = useTrip();
  const clock = useTripClock();
  const cases = useCases();
  const [busy, setBusy] = useState<string | null>(null);
  const [lastInjected, setLastInjected] = useState<{ id: string; sev: Severity; queued: boolean } | null>(null);

  const run = async (key: string, fn: () => Promise<string | void>) => {
    setBusy(key);
    try {
      const msg = await fn();
      if (msg) toast.success(msg);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const waiting = (cases ?? []).filter((c) => c.synced && c.severity === 1 && !c.first_responded_at && c.status === "open");
  const openCases = (cases ?? []).filter((c) => c.synced && c.status !== "resolved" && c.status !== "closed");

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="flex items-center gap-2 font-heading text-3xl font-semibold text-primary"><FlaskConical className="size-7 text-teal-ink" aria-hidden /> Simulation Panel</h1>
        <p className="text-sm text-muted-foreground">Prototype-only controls to demo every flow end to end. None of this exists in the real product.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <Card className="space-y-4 p-4">
            <h2 className="font-heading text-lg font-semibold text-primary">Connection</h2>
            <Toggle on={forcedOffline} onChange={setForcedOffline} icon={forcedOffline ? CloudOff : Wifi} label={forcedOffline ? "Offline mode is ON" : "Simulate offline mode"} hint="Makes the traveller app behave as if there is no data: queued writes, offline SOS (SMS and call), cached trip pack." />
            <p className="text-xs text-muted-foreground">Status now: <strong className={online ? "text-teal-ink" : "text-amber-700 dark:text-amber-300"}>{online ? "Online" : "Offline"}</strong>. This only affects the traveller app's network. The Captain Console is always "online", so while the traveller is offline it cannot reach them and the app shows its last known state. (On a real device, turning on flight mode works too.)</p>
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="font-heading text-lg font-semibold text-primary">Trip clock</h2>
            <p className="text-sm text-muted-foreground">
              {clock && trip ? <>Trip time now: <strong className="text-primary">{formatDay(clock.localYmd, { weekday: "short", day: "numeric", month: "short" })}, {formatHm(`${String(clock.localHour).padStart(2, "0")}:${String(clock.now.getUTCMinutes()).padStart(2, "0")}`)} Bali time</strong>{clock.currentDay ? `, Day ${clock.currentDay} of ${clock.dayCount}` : `, ${clock.daysToDeparture} days to departure`}.</> : "Loading"}
            </p>
            <div className="grid gap-2">
              {(Object.keys(PHASE_INFO) as DemoPhase[]).map((p) => (
                <button key={p} onClick={() => setPhase(p)} aria-pressed={phase === p} className={cn("rounded-xl border-2 p-3 text-left transition", phase === p ? "border-teal bg-teal-wash" : "border-border bg-card")}>
                  <span className="block text-sm font-semibold text-primary">{PHASE_INFO[p].label}</span>
                  <span className="block text-xs text-muted-foreground">{PHASE_INFO[p].description}</span>
                </button>
              ))}
            </div>
            <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Time-warp</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={() => { warpClockMinutes(60); toast.success("Skipped ahead 1 hour. Services that ended now ask for feedback."); }}><FastForward /> +1 hour</Button>
              <Button variant="outline" size="sm" onClick={() => { warpClockMinutes(180); toast.success("Skipped ahead 3 hours."); }}><FastForward /> +3 hours</Button>
              <Button variant="teal" size="sm" onClick={() => run("t8", async () => { await jumpClockTo(20, 0); return "Jumped to 8:00 pm. The evening brief is delivered."; })} loading={busy === "t8"}><FastForward /> Jump to 8 pm (evening brief)</Button>
              <Button variant="outline" size="sm" onClick={() => run("t8am", async () => { await jumpClockTo(8, 0); return "Jumped to 8:00 am."; })} loading={busy === "t8am"}><FastForward /> Jump to 8 am</Button>
            </div>
            <Button asChild variant="soft" size="sm" className="w-full"><Link href="/brief" target="_blank">Open the evening brief</Link></Button>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="space-y-3 p-4">
            <h2 className="font-heading text-lg font-semibold text-primary">Ops team behaviour (new cases)</h2>
            <div className="grid gap-2">
              {MODES.map((m) => (
                <button key={m.id} onClick={() => setSimMode(m.id)} aria-pressed={simMode === m.id} className={cn("rounded-xl border-2 p-3 text-left transition", simMode === m.id ? "border-teal bg-teal-wash" : "border-border bg-card")}>
                  <span className="block text-sm font-semibold text-primary">{m.label}</span>
                  <span className="block text-xs text-muted-foreground">{m.hint}</span>
                </button>
              ))}
            </div>
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-primary"><Syringe className="size-5 text-teal-ink" aria-hidden /> Inject a mock support case</h2>
            <p className="text-sm text-muted-foreground">Creates a real case in the traveller app (and the console) as if the traveller had reported it.</p>
            <div className="grid gap-2">
              {([1, 2, 3, 4] as Severity[]).map((s) => (
                <button key={s} disabled={busy !== null} onClick={() => run(`inj${s}`, async () => {
                  const r = await injectCase(s);
                  setLastInjected({ id: r.caseId, sev: s, queued: r.queued });
                  return r.queued ? "Saved on the traveller's phone only (offline). It reaches the team when they reconnect." : `Sev ${s} case injected.`;
                })} className="flex items-start gap-3 rounded-xl border border-border bg-card p-3 text-left transition active:scale-[0.99] disabled:opacity-60">
                  <SeverityBadge severity={s} className="mt-0.5 shrink-0" />
                  <span className="text-sm text-primary">{INJECT_PRESETS[s].title}</span>
                </button>
              ))}
            </div>
            {lastInjected && (
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="default"><Link href={`/case?id=${lastInjected.id}`} target="_blank">Traveller tracker</Link></Button>
                <Button asChild size="sm" variant="outline"><Link href="/captain">Captain Console</Link></Button>
              </div>
            )}
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-primary"><AlarmClockOff className="size-5 text-teal-ink" aria-hidden /> Captain not responding</h2>
            <p className="text-sm text-muted-foreground">Triggers auto-escalation on an unacknowledged Sev-1 case: Captain, then duty manager (60 s), then senior lead (5 min).</p>
            {waiting.length === 0 ? (
              <p className="rounded-xl bg-secondary p-3 text-sm text-muted-foreground">No unacknowledged Sev-1 case. Inject one above (use Manual ops mode so it stays unanswered).</p>
            ) : (
              waiting.map((c) => (
                <div key={c.id} className="rounded-xl border border-border bg-card p-3">
                  <p className="line-clamp-2 text-sm font-semibold text-primary">{c.title}</p>
                  <p className="text-xs text-muted-foreground">Escalation level {c.escalation_level}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Button size="sm" variant="destructive" loading={busy === `cu${c.id}`} onClick={() => run(`cu${c.id}`, async () => { await makeCaptainUnresponsive(c.id, "captain_unreachable"); return "Captain unresponsive: escalated to the duty manager."; })}>Captain unreachable</Button>
                    <Button size="sm" variant="outline" loading={busy === `na${c.id}`} onClick={() => run(`na${c.id}`, async () => { await makeCaptainUnresponsive(c.id, "nobody_answers"); return "Escalated. The senior lead is paged at 5 minutes."; })}>Nobody answers</Button>
                  </div>
                </div>
              ))
            )}
            <div className="grid grid-cols-2 gap-2 border-t border-border/70 pt-3">
              <Button variant="outline" size="sm" disabled={openCases.length === 0} onClick={() => run("w1", async () => `Skipped ahead 1 minute on ${await warpCases(60)} open case(s).`)}><Timer /> +1 min on open cases</Button>
              <Button variant="outline" size="sm" disabled={openCases.length === 0} onClick={() => run("w5", async () => `Skipped ahead 5 minutes on ${await warpCases(300)} open case(s).`)}><Timer /> +5 min on open cases</Button>
            </div>
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="font-heading text-lg font-semibold text-primary">Booking edit helpers</h2>
            <Button variant="outline" size="sm" className="w-full" onClick={() => run("exp", async () => { const n = await expirePriceHolds(); return n ? `${n} price hold(s) expired. The traveller must request a new quote.` : "No open quotes to expire."; })}><Timer /> Expire open price holds (15-minute rule)</Button>
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-primary"><ShieldAlert className="size-5 text-teal-ink" aria-hidden /> Reset</h2>
            <p className="text-sm text-muted-foreground">Wipes this browser's local trip data (cases, chat, feedback, edits, offline pack) and re-seeds the mock trip.</p>
            <Button variant="destructive" size="sm" loading={busy === "reset"} onClick={() => { if (window.confirm("Reset all local demo data?")) void run("reset", async () => { await resetDemoData(); return "Demo data reset."; }); }}><RotateCcw /> Reset demo data</Button>
          </Card>
        </div>
      </div>

      <Card className="p-4">
        <h2 className="mb-3 font-heading text-lg font-semibold text-primary">The three mandatory flows, step by step</h2>
        <div className="grid gap-4 text-sm md:grid-cols-3">
          <div>
            <p className="font-semibold text-primary">1. Support escalation with offline fallback</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5 text-muted-foreground">
              <li>Traveller app: open the Avni tab, tap "My driver hasn't shown up at the airport".</li>
              <li>Avni triages Sev 1, opens a case, shows the SLA timer.</li>
              <li>Watch the tracker (or answer from the Captain Console in manual mode).</li>
              <li>Switch on offline mode here, tap SOS: see SMS and call fallback plus cached info.</li>
              <li>Switch offline off: queued items sync.</li>
            </ol>
          </div>
          <div>
            <p className="font-semibold text-primary">2. Booking edit with price confirmation</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5 text-muted-foreground">
              <li>More, Edit booking, Room upgrade, pick the Ubud stay, Pool Villa.</li>
              <li>Availability check, then the price card with a 15-minute hold.</li>
              <li>Confirm and pay (demo). Never auto-charged.</li>
              <li>Captain applies it (scripted, or approve in the console Booking edits tab).</li>
              <li>Promise Lock and voucher update.</li>
            </ol>
          </div>
          <div>
            <p className="font-semibold text-primary">3. Post-service feedback</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5 text-muted-foreground">
              <li>Set the trip clock to "On trip".</li>
              <li>Trip home shows "How was ...?". Tap thumbs-down.</li>
              <li>Add tags, send. A Sev 2 case opens with a 2-hour recovery SLA.</li>
              <li>Thank-you screen links to the case tracker.</li>
              <li>Try it offline: it queues and sends on reconnect.</li>
            </ol>
          </div>
        </div>
      </Card>
    </div>
  );
}

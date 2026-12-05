"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertOctagon,
  Bot,
  CheckCircle2,
  Clock,
  Hand,
  Inbox,
  MapPin,
  MessageSquare,
  PhoneCall,
  Receipt,
  Send,
  Siren,
  Truck,
  UserRound,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, EmptyState, useTicker } from "@/components/shared/common";
import { SeverityBadge } from "@/components/support/severity-badge";
import { SlaTimer } from "@/components/support/sla-timer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { triage } from "@/lib/avni/triage";
import {
  consoleAcknowledge,
  consoleApproveEdit,
  consoleAssign,
  consoleDenyEdit,
  consoleEscalate,
  consolePostUpdate,
  consoleResolve,
  consoleSupplierContacted,
} from "@/lib/data/consoleActions";
import { useCaseEvents, useCases, useEditRequests, useMessages, useTrip, useTripClock, useUsers } from "@/lib/data/hooks";
import { getSlaState } from "@/lib/logic/sla";
import { PEOPLE, type Person } from "@/lib/sim/caseScript";
import { useDemo } from "@/lib/state/stores";
import { formatCountdown, formatDateTime } from "@/lib/time/dates";
import { cn, errorMessage, formatInr } from "@/lib/utils";
import type { Case, EditRequest, SimMode } from "@/lib/types";

const MODE_LABEL: Record<SimMode, string> = {
  normal: "Auto: Captain responds",
  captain_unreachable: "Auto: Captain unreachable",
  nobody_answers: "Auto: nobody answers",
  manual: "Manual: I respond here",
};

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    o.start();
    o.stop(ctx.currentTime + 0.55);
  } catch {
    // Browsers block audio until the page has had a click. The toast still shows.
  }
}

export function CaptainConsole() {
  const cases = useCases();
  const edits = useEditRequests();
  const operatorId = useDemo((s) => s.operatorId);
  const setOperatorId = useDemo((s) => s.setOperatorId);
  const simMode = useDemo((s) => s.simMode);
  const setSimMode = useDemo((s) => s.setSimMode);
  const operator = PEOPLE.find((p) => p.id === operatorId) ?? PEOPLE[0];
  const [tab, setTab] = useState<"cases" | "edits">("cases");
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  // Notification when a new Sev-1/Sev-2 case arrives (and when an edit awaits approval)
  const seenCases = useRef<Set<string> | null>(null);
  const seenEdits = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!cases) return;
    const synced = cases.filter((c) => c.synced);
    if (seenCases.current === null) {
      seenCases.current = new Set(synced.map((c) => c.id));
      return;
    }
    for (const c of synced) {
      if (seenCases.current.has(c.id)) continue;
      seenCases.current.add(c.id);
      setFresh((f) => new Set(f).add(c.id));
      if (c.severity <= 2) {
        beep();
        toast.error(`New Sev ${c.severity} case: ${c.title}`, { duration: 20_000, action: { label: "Open", onClick: () => { setTab("cases"); setSelectedId(c.id); } } });
      } else {
        toast.info(`New Sev ${c.severity} case: ${c.title}`);
      }
    }
  }, [cases]);
  useEffect(() => {
    if (!edits) return;
    const waiting = edits.filter((e) => e.status === "accepted");
    if (seenEdits.current === null) {
      seenEdits.current = new Set(waiting.map((e) => e.id));
      return;
    }
    for (const e of waiting) {
      if (seenEdits.current.has(e.id)) continue;
      seenEdits.current.add(e.id);
      toast.warning(`Booking change awaiting approval: ${e.quote?.title ?? e.description}`, { duration: 15_000, action: { label: "Open", onClick: () => setTab("edits") } });
    }
  }, [edits]);

  const synced = useMemo(() => cases?.filter((c) => c.synced) ?? [], [cases]);
  const waitingOnTraveller = (cases?.length ?? 0) - synced.length;
  const open = synced.filter((c) => c.status !== "resolved" && c.status !== "closed");
  const urgent = open.filter((c) => c.severity <= 2 && !c.first_responded_at);
  const editsWaiting = edits?.filter((e) => e.status === "accepted").length ?? 0;

  useEffect(() => {
    const base = "Holiday Tribe Ops";
    document.title = urgent.length ? `(${urgent.length}) URGENT - ${base}` : base;
    return () => {
      document.title = base;
    };
  }, [urgent.length]);

  const list = useMemo(() => {
    const rows = synced.filter((c) => (filter === "all" ? true : filter === "open" ? c.status !== "resolved" && c.status !== "closed" : c.status === "resolved" || c.status === "closed"));
    return rows.sort((a, b) => a.severity - b.severity || b.created_at.localeCompare(a.created_at));
  }, [synced, filter]);

  const selected = synced.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-semibold text-primary">Captain Console</h1>
          <p className="text-sm text-muted-foreground">You are the human side of the support flows. Whatever you do here appears live in the traveller app.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-muted-foreground">
            Acting as
            <select value={operatorId} onChange={(e) => setOperatorId(e.target.value)} className="mt-1 block h-10 rounded-lg border border-input bg-card px-3 text-sm font-semibold text-primary">
              {PEOPLE.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.role})</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            Ops mode for new cases
            <select value={simMode} onChange={(e) => setSimMode(e.target.value as SimMode)} className="mt-1 block h-10 rounded-lg border border-input bg-card px-3 text-sm font-semibold text-primary">
              {(Object.keys(MODE_LABEL) as SimMode[]).map((m) => (
                <option key={m} value={m}>{MODE_LABEL[m]}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="rounded-2xl border border-teal-ink/30 bg-teal-wash p-3 text-xs leading-5 text-foreground/85">
        <strong className="text-teal-ink">How to demo:</strong> open the traveller app in another tab, set ops mode to <em>Manual</em>, then tap SOS or ask Avni about a problem there. The case lands here with an alert. Acknowledge, update and resolve it and watch the traveller's tracker move. The console and the app share this browser's IndexedDB, so it works across tabs on one device.
        {simMode !== "manual" && <span className="ml-1 font-semibold text-primary">Right now ops mode is "{MODE_LABEL[simMode]}", so a scripted ops team answers unless you act first.</span>}
      </div>

      {urgent.length > 0 && (
        <div role="alert" className="flex items-center gap-3 rounded-2xl bg-sev-1 p-4 text-white shadow-lift">
          <Siren className="size-6 shrink-0" aria-hidden />
          <p className="font-semibold">{urgent.length} urgent case{urgent.length === 1 ? " needs" : "s need"} a human now: {urgent.map((c) => `Sev ${c.severity}`).join(", ")}.</p>
        </div>
      )}

      <div className="flex gap-1 rounded-xl bg-card p-1 shadow-card" role="tablist">
        {([
          ["cases", `Support cases (${open.length} open)`],
          ["edits", `Booking edits${editsWaiting ? ` (${editsWaiting} awaiting)` : ""}`],
        ] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition", tab === k ? "bg-teal text-ink shadow-sm" : "text-muted-foreground hover:bg-secondary")}>
            {label}
          </button>
        ))}
      </div>

      {tab === "cases" ? (
        <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
          <section aria-label="Incoming case queue" className="space-y-3">
            <div className="flex gap-1.5">
              {(["open", "resolved", "all"] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={cn("rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition", filter === f ? "bg-teal/15 text-teal-ink ring-1 ring-inset ring-teal/40" : "bg-card text-muted-foreground hover:text-foreground")}>{f}</button>
              ))}
            </div>
            {waitingOnTraveller > 0 && (
              <p className="rounded-xl bg-amber-50 dark:bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-100">{waitingOnTraveller} case{waitingOnTraveller === 1 ? " is" : "s are"} waiting on the traveller's connection and cannot be actioned yet.</p>
            )}
            {cases === null ? null : list.length === 0 ? (
              <EmptyState icon={Inbox} title={filter === "open" ? "Inbox zero" : "Nothing here"} body="New cases from the traveller app appear here instantly, Sev 1 first." />
            ) : (
              <ul className="space-y-2">
                {list.map((c) => (
                  <li key={c.id}><QueueRow c={c} active={c.id === selectedId} fresh={fresh.has(c.id)} onSelect={() => { setSelectedId(c.id); setFresh((f) => { const n = new Set(f); n.delete(c.id); return n; }); }} /></li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Case detail">
            {selected ? <CaseDetail key={selected.id} c={selected} operator={operator} /> : <EmptyState icon={MessageSquare} title="Select a case" body="Pick a case from the queue to see the traveller, Avni's triage and your actions." className="h-full min-h-[260px] justify-center" />}
          </section>
        </div>
      ) : (
        <EditApprovals operator={operator} />
      )}
    </div>
  );
}

function QueueRow({ c, active, fresh, onSelect }: { c: Case; active: boolean; fresh: boolean; onSelect: () => void }) {
  const now = useTicker(1000);
  const sla = getSlaState(c, now);
  const users = useUsers();
  const owner = c.owner_id && users ? users[c.owner_id]?.full_name : undefined;
  const resolved = c.status === "resolved" || c.status === "closed";
  return (
    <button onClick={onSelect} className={cn("w-full rounded-2xl border-2 bg-card p-3.5 text-left shadow-card transition", active ? "border-teal" : "border-transparent hover:border-border")}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SeverityBadge severity={c.severity} />
          {fresh && <Badge variant="danger">NEW</Badge>}
        </div>
        <span className="text-[11px] capitalize text-muted-foreground">{c.status.replace("_", " ")}</span>
      </div>
      <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-primary">{c.title}</p>
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><UserRound className="size-3.5" aria-hidden />{owner ?? "Unassigned"}</span>
        {!resolved && sla.remainingMs !== null && (
          <span className={cn("tabular flex items-center gap-1 font-semibold", sla.breached ? "text-sev-1" : "text-primary")}>
            <Clock className="size-3.5" aria-hidden />{sla.breached ? `Overdue ${formatCountdown(-sla.remainingMs)}` : formatCountdown(sla.remainingMs)}
          </span>
        )}
        {resolved && <span className="flex items-center gap-1 text-teal-ink"><CheckCircle2 className="size-3.5" aria-hidden />Resolved</span>}
      </div>
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="text-sm text-primary">{children}</div>
    </div>
  );
}

function CaseDetail({ c, operator }: { c: Case; operator: Person }) {
  const events = useCaseEvents(c.id);
  const messages = useMessages();
  const users = useUsers();
  const trip = useTrip();
  const clock = useTripClock();
  const [busy, setBusy] = useState<string | null>(null);
  const [update, setUpdate] = useState("");
  const [eta, setEta] = useState("");
  const [alsoChat, setAlsoChat] = useState(true);
  const [note, setNote] = useState("");
  const [comp, setComp] = useState("");
  const [supplierNote, setSupplierNote] = useState("");

  const reporter = users?.[c.reporter_id];
  const owner = c.owner_id ? users?.[c.owner_id] : undefined;
  const resolved = c.status === "resolved" || c.status === "closed";
  const thread = (messages ?? []).filter((m) => m.case_id === c.id);
  const summary = triage(`${c.title}. ${c.description ?? ""}`, { localHour: clock?.localHour });

  const run = async (key: string, fn: () => Promise<void>, ok: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SeverityBadge severity={c.severity} long />
          <span className="text-xs text-muted-foreground">Opened {formatDateTime(c.created_at)} · {c.channel === "sms" ? "SMS" : c.source}</span>
        </div>
        <h2 className="mt-2 font-heading text-xl font-semibold leading-snug text-primary">{c.title}</h2>
        {c.description && c.description !== c.title && <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>}
        <div className="mt-3"><SlaTimer c={c} /></div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-3 p-4">
          <p className="flex items-center gap-2 font-heading text-base font-semibold text-primary"><UserRound className="size-4 text-teal-ink" aria-hidden /> Traveller</p>
          <div className="flex items-center gap-3">
            <Avatar name={reporter?.full_name ?? "Traveller"} size={44} />
            <div>
              <p className="text-sm font-semibold text-primary">{reporter?.full_name ?? "Traveller"}</p>
              <p className="text-xs text-muted-foreground">{reporter?.phone}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Trip">{trip?.title}</Field>
            <Field label="Booking">{trip?.booking_id}</Field>
            <Field label="Travellers">{trip?.traveller_count} ({trip?.meta.traveller_names.join(", ")})</Field>
            <Field label="Speaks">{reporter?.languages?.join(", ")}</Field>
          </div>
          <Field label="Location">
            {c.location_lat !== undefined ? (
              <a className="inline-flex items-center gap-1 font-semibold text-teal-ink underline-offset-2 hover:underline" href={`https://www.openstreetmap.org/?mlat=${c.location_lat}&mlon=${c.location_lng}#map=16/${c.location_lat}/${c.location_lng}`} target="_blank" rel="noreferrer">
                <MapPin className="size-3.5" aria-hidden /> {c.location_lat.toFixed(4)}, {c.location_lng?.toFixed(4)}
              </a>
            ) : (
              <span className="text-muted-foreground">Not shared (permission off or unavailable)</span>
            )}
          </Field>
        </Card>

        <Card className="space-y-3 p-4">
          <p className="flex items-center gap-2 font-heading text-base font-semibold text-primary"><Bot className="size-4 text-teal-ink" aria-hidden /> Avni's triage summary</p>
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={summary.severity} long />
            <Badge variant="muted">{summary.confidence} confidence</Badge>
            {summary.severity !== c.severity && <Badge variant="warning">Case severity differs</Badge>}
          </div>
          <Field label="Category"><span className="capitalize">{summary.category}</span></Field>
          <Field label="Why"> {summary.reasons.join("; ")}</Field>
          <Field label="Rule">Avni promotes, never demotes: when unsure she picks the more severe level.</Field>
          {thread.length > 0 && (
            <div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Conversation</p>
              <ul className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl bg-secondary/60 p-2.5 text-xs">
                {thread.map((m) => (
                  <li key={m.id}><strong className="capitalize">{m.sender_type}:</strong> {m.content.slice(0, 220)}{m.content.length > 220 ? "..." : ""}</li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-heading text-base font-semibold text-primary">Quick actions</p>
          <p className="text-xs text-muted-foreground">Owner: <strong className="text-primary">{owner?.full_name ?? "Unassigned"}</strong> · acting as {operator.first}</p>
        </div>
        {resolved ? (
          <p className="flex items-center gap-2 rounded-xl bg-teal-wash p-3 text-sm text-foreground"><CheckCircle2 className="size-4 shrink-0 text-teal-ink" aria-hidden /> Resolved. {c.resolution_note}{c.compensation_offered ? ` Compensation: ${c.compensation_offered}.` : ""}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Button variant="default" size="sm" disabled={Boolean(c.first_responded_at) || busy !== null} loading={busy === "ack"} onClick={() => run("ack", () => consoleAcknowledge(c.id, operator), "Acknowledged. The traveller sees the Captain is on it.")}>
                <Hand /> Acknowledge
              </Button>
              <Button variant="outline" size="sm" disabled={c.owner_id === operator.id || busy !== null} loading={busy === "assign"} onClick={() => run("assign", () => consoleAssign(c.id, operator), `Assigned to ${operator.first}.`)}>
                <UserRound /> Assign to me
              </Button>
              <Button variant="outline" size="sm" disabled={busy !== null} loading={busy === "sup"} onClick={() => run("sup", () => consoleSupplierContacted(c.id, operator, supplierNote), "Logged: supplier contacted.")}>
                <Truck /> Supplier contacted
              </Button>
              <Button variant="destructive" size="sm" disabled={c.escalation_level >= 2 || busy !== null} loading={busy === "esc"} onClick={() => run("esc", () => consoleEscalate(c.id, operator), "Escalated up the chain.")}>
                <ArrowUpRight /> Escalate
              </Button>
            </div>
            <Input value={supplierNote} onChange={(e) => setSupplierNote(e.target.value)} placeholder="Optional note for 'Supplier contacted', e.g. Called Made, backup car in 12 min" className="h-10 text-sm" />

            <div className="space-y-2 rounded-2xl bg-secondary/60 p-3">
              <label htmlFor="upd" className="text-sm font-semibold text-primary">Post an update to the traveller</label>
              <Textarea id="upd" value={update} onChange={(e) => setUpdate(e.target.value)} placeholder="What is happening and what happens next?" className="min-h-[72px]" />
              <div className="flex flex-wrap items-center gap-3">
                <Input value={eta} onChange={(e) => setEta(e.target.value)} placeholder="Next update ETA, e.g. 10 minutes" className="h-10 max-w-[260px] text-sm" />
                <label className="flex items-center gap-2 text-xs font-medium text-primary"><input type="checkbox" checked={alsoChat} onChange={(e) => setAlsoChat(e.target.checked)} className="size-4 accent-teal" /> Also message in chat</label>
                <Button size="sm" disabled={!update.trim() || busy !== null} loading={busy === "upd"} onClick={() => run("upd", async () => { await consolePostUpdate(c.id, operator, update, eta, alsoChat); setUpdate(""); setEta(""); }, "Update sent.")}>
                  <Send /> Send update
                </Button>
              </div>
            </div>

            <div className="space-y-2 rounded-2xl border border-teal-ink/30 bg-teal-wash p-3">
              <label htmlFor="res" className="text-sm font-semibold text-teal-ink">Resolve</label>
              <Textarea id="res" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Written resolution the traveller will see (required)" className="min-h-[64px]" />
              <div className="flex flex-wrap items-center gap-3">
                <Input value={comp} onChange={(e) => setComp(e.target.value)} placeholder="Compensation, e.g. INR 1,500 ride credit" className="h-10 max-w-[300px] text-sm" />
                <Button size="sm" variant="teal" disabled={!note.trim() || busy !== null} loading={busy === "res"} onClick={() => run("res", async () => { await consoleResolve(c.id, operator, note, comp); setNote(""); setComp(""); }, "Resolved. The traveller sees your note.")}>
                  <CheckCircle2 /> Resolve case
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <Card className="p-4">
        <p className="mb-3 font-heading text-base font-semibold text-primary">Case history</p>
        {!events ? null : (
          <ol className="space-y-3">
            {[...events].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((e) => (
              <li key={e.id} className="flex gap-3 text-sm">
                <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-teal-ink">{e.event_type === "escalated" ? <AlertOctagon className="size-3.5" aria-hidden /> : e.event_type === "call_made" ? <PhoneCall className="size-3.5" aria-hidden /> : <CheckCircle2 className="size-3.5" aria-hidden />}</span>
                <div>
                  <p className="font-semibold capitalize text-primary">{e.event_type.replace("_", " ")} <span className="text-xs font-normal text-muted-foreground">{formatDateTime(e.created_at)}</span></p>
                  <p className="text-foreground/80">{e.description}</p>
                  <p className="text-[11px] text-muted-foreground">{e.metadata.by_console ? `Console: ${e.metadata.operator}` : e.metadata.simulated ? "Simulated ops" : "System"}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}

// ================================================================ booking edit approvals
function EditApprovals({ operator }: { operator: Person }) {
  const edits = useEditRequests();
  const now = useTicker(1000);
  if (!edits) return null;
  const rows = edits.filter((e) => e.status !== "pending");
  if (rows.length === 0) {
    return <EmptyState icon={Receipt} title="No booking edits yet" body="When a traveller requests a change, you see the quote here, and approve or deny it once they confirm." />;
  }
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {rows.map((e) => (
        <EditCard key={e.id} er={e} operator={operator} now={now} />
      ))}
    </div>
  );
}

function EditCard({ er, operator, now }: { er: EditRequest; operator: Person; now: number }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const q = er.quote;
  const remaining = er.price_held_until ? Date.parse(er.price_held_until) - now : 0;

  const run = async (key: string, fn: () => Promise<void>, ok: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const tone: Record<string, "gold" | "info" | "live" | "success" | "muted" | "warning" | "danger"> = { quoted: "gold", accepted: "live", applied: "success", rejected: "muted", expired: "warning", unavailable: "danger", processing: "info", pending: "muted" };
  const label: Record<string, string> = { quoted: "Quote sent, awaiting traveller", accepted: "Confirmed: needs your approval", applied: "Applied", rejected: "Declined or denied", expired: "Price hold expired", unavailable: "Unavailable", processing: "Applying", pending: "Checking" };

  return (
    <Card className={cn("space-y-3 p-4", er.status === "accepted" && "border-2 border-teal")}>
      <div className="flex items-center justify-between gap-2">
        <Badge variant={tone[er.status]}>{label[er.status]}</Badge>
        <span className="text-xs text-muted-foreground">{formatDateTime(er.created_at)}</span>
      </div>
      <div>
        <p className="font-heading text-lg font-semibold leading-snug text-primary">{q?.title ?? er.description}</p>
        <p className="text-xs capitalize text-muted-foreground">{er.category.replace("_", " ")} · Riya Sharma · {er.id.slice(0, 8)}</p>
      </div>

      {q && (
        <div className="rounded-xl bg-secondary/60 p-3 text-sm">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="text-[11px] text-muted-foreground">Old</p><p className="font-semibold text-primary">{formatInr(q.old_price_inr)}</p></div>
            <div><p className="text-[11px] text-muted-foreground">New</p><p className="font-semibold text-primary">{formatInr(q.new_price_inr)}</p></div>
            <div><p className="text-[11px] text-muted-foreground">Difference</p><p className={cn("font-semibold", q.difference_inr > 0 ? "text-sev-1" : q.difference_inr < 0 ? "text-emerald-700 dark:text-emerald-300" : "text-primary")}>{q.difference_inr === 0 ? "None" : formatInr(q.difference_inr, { sign: true })}</p></div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{q.refundability_note}</p>
          <ul className="mt-2 space-y-1 text-xs">
            {q.promise_changes.map((c) => <li key={c.label}><strong>{c.label}:</strong> {c.from} <span aria-hidden>to</span> {c.to}</li>)}
          </ul>
        </div>
      )}

      {er.status === "quoted" && <p className="text-xs text-muted-foreground">Price hold: <strong className="tabular text-primary">{remaining > 0 ? formatCountdown(remaining) : "ended"}</strong>. Nothing to do until the traveller confirms.</p>}
      {er.status === "unavailable" && <p className="text-xs text-red-800 dark:text-red-200">{er.unavailable_reason}</p>}
      {er.status === "rejected" && <p className="text-xs text-muted-foreground">{er.decline_reason}</p>}
      {er.status === "applied" && <p className="text-xs text-emerald-800 dark:text-emerald-200">Applied by {er.decided_by}. Promise Lock updated and voucher issued.</p>}

      {er.status === "accepted" && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            {er.payment_ref ? `Payment ref ${er.payment_ref} (demo, no money moved). ` : ""}
            {er.manual_review ? "Waiting for you because ops mode was manual." : "The scripted ops team will apply this in a few seconds unless you act first."}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" variant="teal" loading={busy === "ok"} disabled={busy !== null} onClick={() => run("ok", () => consoleApproveEdit(er, operator), "Approved and applied. The traveller's Promise Lock and voucher updated.")}>
              <CheckCircle2 /> Approve and apply
            </Button>
            <Button size="sm" variant="destructive" loading={busy === "no"} disabled={busy !== null || !reason.trim()} onClick={() => run("no", () => consoleDenyEdit(er, operator, reason), "Denied. The traveller is told why.")}>
              Deny
            </Button>
          </div>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason shown to the traveller (required to deny)" className="h-10 text-sm" />
        </div>
      )}
    </Card>
  );
}

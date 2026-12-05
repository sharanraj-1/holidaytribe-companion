"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  CalendarClock,
  Check,
  CircleDashed,
  CloudOff,
  Hourglass,
  MessageCircle,
  Phone,
  ShieldCheck,
  Timer,
  Utensils,
  XCircle,
  Footprints,
  Ban,
} from "lucide-react";
import { toast } from "sonner";
import { ErrorNote, useTicker } from "@/components/shared/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { confirmEdit, declineEdit, requestEditQuote, type QuoteInput } from "@/lib/data/actions";
import { useCaptain, useEditRequests, useInclusions, useTrip } from "@/lib/data/hooks";
import { EDIT_CATEGORIES, categoryInfo, optionsFor } from "@/lib/edit/catalog";
import { useDemo, useIsOnline } from "@/lib/state/stores";
import { formatCountdown, formatDateTime } from "@/lib/time/dates";
import { cn, errorMessage, formatInr, telHref } from "@/lib/utils";
import type { EditCategory, EditRequest, EditStatus } from "@/lib/types";

const CAT_ICON: Record<EditCategory, React.ComponentType<{ className?: string }>> = {
  room_upgrade: BedDouble,
  activity_swap: Footprints,
  meal_change: Utensils,
  date_shift: CalendarClock,
  cancellation: Ban,
};

const STATUS_BADGE: Record<EditStatus, { label: string; variant: "success" | "warning" | "danger" | "muted" | "info" | "gold" }> = {
  pending: { label: "Checking", variant: "muted" },
  quoted: { label: "Quote ready", variant: "gold" },
  accepted: { label: "With your Captain", variant: "info" },
  processing: { label: "Applying", variant: "info" },
  applied: { label: "Applied", variant: "success" },
  rejected: { label: "Not applied", variant: "muted" },
  expired: { label: "Price expired", variant: "warning" },
  unavailable: { label: "Not available", variant: "danger" },
};

// ================================================================ top-level flow
export function EditFlow() {
  const trip = useTrip();
  const requests = useEditRequests();
  const online = useIsOnline();
  const people = useCaptain();
  const [mode, setMode] = useState<"list" | "form">("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Open the in-progress request automatically (survives reloads)
  useEffect(() => {
    if (selectedId || !requests) return;
    const live = requests.find((r) => r.status === "quoted" || r.status === "accepted");
    if (live) setSelectedId(live.id);
  }, [requests, selectedId]);

  if (!trip || !requests) return null;
  const selected = requests.find((r) => r.id === selectedId) ?? null;

  if (selected) {
    return (
      <RequestView
        er={selected}
        onBack={() => setSelectedId(null)}
        onRetry={() => {
          setSelectedId(null);
          setMode("form");
        }}
      />
    );
  }

  if (mode === "form") {
    return (
      <EditForm
        onCancel={() => setMode("list")}
        onCreated={(id) => {
          setSelectedId(id);
          setMode("list");
        }}
      />
    );
  }

  return (
    <div className="space-y-4 px-4">
      {!online && (
        <Card className="border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-4">
          <div className="flex items-start gap-3 text-amber-950 dark:text-amber-100">
            <CloudOff className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <p className="font-semibold">Booking changes need a connection</p>
              <p className="mt-1 text-sm">Prices and availability are checked live with suppliers, so this cannot work offline. You can still read your earlier requests below.</p>
              {people?.captain?.phone && (
                <Button asChild variant="default" size="sm" className="mt-3"><a href={telHref(people.captain.phone)}><Phone /> Call Captain {people.captain.full_name.split(" ")[0]}</a></Button>
              )}
            </div>
          </div>
        </Card>
      )}

      <Card className="p-4">
        <p className="font-heading text-lg font-semibold text-primary">Change something in your booking</p>
        <p className="mt-1 text-sm text-muted-foreground">
          You always see the exact price before anything is charged. Nothing is ever auto-confirmed: you decide.
        </p>
        <Button className="mt-4 w-full" size="lg" onClick={() => setMode("form")} disabled={!online}>
          New change request <ArrowRight />
        </Button>
      </Card>

      <div>
        <h2 className="mb-2 font-heading text-lg font-semibold text-primary">Your requests</h2>
        {requests.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border bg-card/60 p-6 text-center text-sm text-muted-foreground">No change requests yet.</p>
        ) : (
          <ul className="space-y-2">
            {requests.map((r) => {
              const b = STATUS_BADGE[r.status];
              const Icon = CAT_ICON[r.category];
              return (
                <li key={r.id}>
                  <button onClick={() => setSelectedId(r.id)} className="w-full text-left">
                    <Card className="flex items-center gap-3 p-3.5 transition active:scale-[0.99]">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-teal-ink"><Icon className="size-5" aria-hidden /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-primary">{r.quote?.title ?? r.description}</p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(r.created_at)}{r.quote ? ` · ${formatInr(r.quote.difference_inr, { sign: true })}` : ""}</p>
                      </div>
                      <Badge variant={b.variant}>{b.label}</Badge>
                    </Card>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Something else?{" "}
        <Link href={`/help?q=${encodeURIComponent("I want to change something that is not in the list: ")}`} className="font-semibold text-gold-700 underline-offset-2 hover:underline">Message your Captain</Link>
      </p>
    </div>
  );
}

// ================================================================ the request form
function EditForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: (id: string) => void }) {
  const inclusions = useInclusions();
  const online = useIsOnline();
  const [category, setCategory] = useState<EditCategory | null>(null);
  const [targetId, setTargetId] = useState<string>("");
  const [optionId, setOptionId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const info = category ? categoryInfo(category) : null;
  const targets = useMemo(
    () => (info?.targets && inclusions ? inclusions.filter((i) => info.targets!.includes(i.category) && !i.details.cancelled) : []),
    [info, inclusions],
  );
  const options = category ? optionsFor(category) : [];
  const needsTarget = Boolean(info?.targets);
  const canSubmit = Boolean(category && optionId && (!needsTarget || targetId) && online);

  // Staged messages while the (simulated) supplier check runs
  useEffect(() => {
    if (!busy) return;
    setStage(0);
    const t1 = setTimeout(() => setStage(1), 900);
    return () => clearTimeout(t1);
  }, [busy]);

  const submit = async () => {
    if (!category) return;
    setBusy(true);
    setError(null);
    try {
      const input: QuoteInput = { category, optionId, targetInclusionId: targetId || undefined, notes: notes.trim() || undefined };
      const er = await requestEditQuote(input);
      onCreated(er.id);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (busy) {
    const steps = ["Checking availability with the supplier", "Captain Aastha is preparing your quote"];
    return (
      <div className="px-4">
        <Card className="p-6 text-center" role="status">
          <div className="mx-auto mb-4 size-12 animate-spin rounded-full border-4 border-teal-ink/20 border-t-teal-ink" aria-hidden />
          <p className="font-heading text-lg font-semibold text-primary">One moment</p>
          <ul className="mt-4 space-y-2 text-left text-sm">
            {steps.map((s, i) => (
              <li key={s} className={cn("flex items-center gap-2", i <= stage ? "text-primary" : "text-muted-foreground/50")}>
                {i < stage ? <Check className="size-4 text-teal-ink" aria-hidden /> : i === stage ? <CircleDashed className="size-4 animate-pulse text-teal-ink" aria-hidden /> : <CircleDashed className="size-4" aria-hidden />}
                {s}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5 px-4">
      <fieldset>
        <legend className="mb-2 font-heading text-lg font-semibold text-primary">1. What do you want to change?</legend>
        <div className="grid grid-cols-2 gap-2">
          {EDIT_CATEGORIES.map((c) => {
            const Icon = CAT_ICON[c.id];
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCategory(c.id);
                  setTargetId("");
                  setOptionId("");
                  setError(null);
                }}
                aria-pressed={active}
                className={cn("rounded-2xl border-2 p-3 text-left transition active:scale-[0.98]", active ? "border-teal-ink bg-teal-wash" : "border-border/70 bg-card")}
              >
                <Icon className={cn("size-5", active ? "text-teal-ink" : "text-muted-foreground")} aria-hidden />
                <p className="mt-1.5 text-sm font-semibold text-primary">{c.label}</p>
                <p className="text-xs text-muted-foreground">{c.blurb}</p>
              </button>
            );
          })}
        </div>
      </fieldset>

      {info && needsTarget && (
        <div>
          <label htmlFor="target" className="mb-2 block font-heading text-lg font-semibold text-primary">2. {info.targetLabel}</label>
          <select
            id="target"
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="h-12 w-full rounded-xl border border-input bg-card px-3 text-base shadow-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-0"
          >
            <option value="">Choose one</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.day_number ? `Day ${t.day_number}: ` : ""}
                {t.description}
              </option>
            ))}
          </select>
        </div>
      )}

      {info && (
        <fieldset>
          <legend className="mb-2 font-heading text-lg font-semibold text-primary">{needsTarget ? "3." : "2."} What would you like instead?</legend>
          <div className="space-y-2">
            {options.map((o) => (
              <label key={o.id} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-3.5 transition", optionId === o.id ? "border-teal-ink bg-teal-wash" : "border-border/70 bg-card")}>
                <input type="radio" name="option" value={o.id} checked={optionId === o.id} onChange={() => setOptionId(o.id)} className="mt-1 size-4 accent-teal-deep dark:accent-teal" />
                <span>
                  <span className="block text-sm font-semibold text-primary">{o.label}</span>
                  <span className="block text-xs text-muted-foreground">{o.blurb}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {info && (
        <div>
          <label htmlFor="notes" className="mb-1.5 block text-sm font-semibold text-primary">Anything your Captain should know? (optional)</label>
          <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="For example: we need the quiet side of the property." maxLength={500} />
        </div>
      )}

      {error && <ErrorNote message={error} />}
      {!online && <ErrorNote message="You are offline. Booking changes need a live connection for prices and availability." />}

      <div className="grid grid-cols-2 gap-2 pb-2">
        <Button variant="outline" size="lg" onClick={onCancel}>Back</Button>
        <Button size="lg" variant="accent" onClick={submit} disabled={!canSubmit}>Check price</Button>
      </div>
      <p className="text-center text-xs text-muted-foreground">Checking is free. Nothing is charged until you confirm the exact price.</p>
    </div>
  );
}

// ================================================================ one request: quote, confirm, status
function RequestView({ er, onBack, onRetry }: { er: EditRequest; onBack: () => void; onRetry: () => void }) {
  const people = useCaptain();
  const phone = people?.captain?.phone;
  const q = er.quote;

  return (
    <div className="space-y-4 px-4">
      <button onClick={onBack} className="text-sm font-semibold text-teal-ink">All requests</button>

      {er.status === "unavailable" && (
        <Card className="border-red-200 dark:border-red-500/30 p-5">
          <XCircle className="size-8 text-sev-1" aria-hidden />
          <p className="mt-2 font-heading text-xl font-semibold text-primary">That change is not available</p>
          <p className="mt-2 text-sm leading-6 text-foreground/80">{er.unavailable_reason}</p>
          <div className="mt-4 grid gap-2">
            <Button asChild><Link href={`/help?q=${encodeURIComponent(`Please help me with this change: ${er.description}`)}`}><MessageCircle /> Ask my Captain to try</Link></Button>
            {phone && <Button asChild variant="outline"><a href={telHref(phone)}><Phone /> Call Captain</a></Button>}
            <Button variant="ghost" onClick={onRetry}>Try a different change</Button>
          </div>
        </Card>
      )}

      {q && er.status === "quoted" && <PriceConfirmation er={er} />}

      {q && (er.status === "accepted" || er.status === "applied") && <AfterConfirm er={er} />}

      {er.status === "expired" && q && (
        <Card className="border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-5">
          <Hourglass className="size-8 text-amber-700 dark:text-amber-300" aria-hidden />
          <p className="mt-2 font-heading text-xl font-semibold text-amber-950 dark:text-amber-100">The price hold has ended</p>
          <p className="mt-1 text-sm text-amber-900 dark:text-amber-100">The {formatInr(Math.abs(q.difference_inr))} price for "{q.title}" is no longer guaranteed. You were not charged. Request a fresh quote to continue.</p>
          <Button className="mt-4 w-full" onClick={onRetry}>Get a new quote</Button>
        </Card>
      )}

      {er.status === "rejected" && (
        <Card className="p-5">
          <p className="font-heading text-xl font-semibold text-primary">Not applied</p>
          <p className="mt-1 text-sm text-foreground/80">{er.decline_reason ?? "This change was not applied."}</p>
          <p className="mt-2 text-sm font-semibold text-teal-ink">You have not been charged.</p>
          {er.decided_by && <p className="mt-1 text-xs text-muted-foreground">Decision by {er.decided_by}.</p>}
          <Button className="mt-4 w-full" variant="outline" onClick={onRetry}>Make a different change</Button>
        </Card>
      )}
    </div>
  );
}

function PriceRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between py-2.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("tabular", strong ? "font-heading text-xl font-semibold text-primary" : "font-semibold text-primary")}>{value}</span>
    </div>
  );
}

/** The price-change confirmation card (PRD US-B2): old, new, difference, refundability, 15-minute hold. */
function PriceConfirmation({ er }: { er: EditRequest }) {
  const q = er.quote!;
  const now = useTicker(1000);
  const [busy, setBusy] = useState<"confirm" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const online = useIsOnline();
  const manual = useDemo((s) => s.simMode === "manual");

  const heldUntil = er.price_held_until ? Date.parse(er.price_held_until) : 0;
  const remaining = heldUntil - now;
  const expired = remaining <= 0;
  const diff = q.difference_inr;
  const total = diff > 0 ? "pay" : diff < 0 ? "refund" : "free";
  const cta =
    q.cancellation
      ? `Confirm cancellation and refund ${formatInr(q.cancellation.refund_inr)}`
      : total === "pay"
        ? `Confirm and pay ${formatInr(diff)}`
        : total === "refund"
          ? `Confirm and get ${formatInr(Math.abs(diff))} back`
          : "Confirm change (no charge)";

  const confirm = async () => {
    setBusy("confirm");
    setError(null);
    try {
      const res = await confirmEdit(er.id);
      if (res.status === "expired") toast.warning(res.message);
      else toast.success(res.message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const decline = async () => {
    setBusy("decline");
    try {
      await declineEdit(er.id);
      toast.success("Change declined. You were not charged.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-700">Quote from Captain Aastha</p>
        <h2 className="font-heading text-2xl font-semibold leading-tight text-primary">{q.title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">Availability checked {formatDateTime(q.availability_checked_at)}. {q.supplier_note}</p>
      </div>

      <Card className="overflow-hidden">
        <div className={cn("flex items-center justify-between px-4 py-2.5 text-sm font-semibold", expired ? "bg-red-50 dark:bg-red-500/10 text-red-800 dark:text-red-200" : remaining < 120_000 ? "bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-100" : "bg-teal-wash text-teal-ink")} role="timer">
          <span className="flex items-center gap-2"><Timer className="size-4" aria-hidden /> {expired ? "Price hold ended" : "Price held for you"}</span>
          <span className="tabular font-heading text-lg">{expired ? "0:00" : formatCountdown(remaining)}</span>
        </div>
        <div className="divide-y divide-border/70 px-4">
          <PriceRow label="Old price" value={formatInr(q.old_price_inr)} />
          <PriceRow label="New price" value={formatInr(q.new_price_inr)} />
          <PriceRow label={diff > 0 ? "You pay extra" : diff < 0 ? "You get back" : "Difference"} value={diff === 0 ? "No change" : formatInr(diff, { sign: true })} strong />
        </div>
        <div className="space-y-1 border-t border-border/70 bg-secondary/50 px-4 py-3 text-sm">
          <p className="flex items-center gap-2 font-semibold text-primary">
            <ShieldCheck className="size-4 text-teal-ink" aria-hidden />
            {q.refundability === "refundable" ? "Refundable" : q.refundability === "partly" ? "Partly refundable" : "Non-refundable"}
          </p>
          <p className="text-muted-foreground">{q.refundability_note}</p>
        </div>
      </Card>

      {q.cancellation && (
        <Card className="space-y-2 p-4 text-sm">
          <p className="font-heading text-base font-semibold text-primary">Before you cancel</p>
          <p>{q.cancellation.policy}</p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="rounded-xl bg-red-50 dark:bg-red-500/10 p-3"><p className="text-xs text-red-800 dark:text-red-200">Penalty</p><p className="font-heading text-lg font-semibold text-red-900 dark:text-red-100">{formatInr(q.cancellation.penalty_inr)}</p></div>
            <div className="rounded-xl bg-teal-wash p-3"><p className="text-xs font-medium text-teal-ink">Refund</p><p className="font-heading text-lg font-semibold text-primary">{formatInr(q.cancellation.refund_inr)}</p></div>
          </div>
          <p className="text-muted-foreground">Refund timeline: {q.cancellation.refund_timeline}.</p>
          <p className="text-muted-foreground">Visa Protect: {q.cancellation.visa_protect}</p>
        </Card>
      )}

      <Card className="p-4">
        <p className="mb-2 font-heading text-base font-semibold text-primary">What changes in your Promise Lock</p>
        <ul className="space-y-2.5">
          {q.promise_changes.map((c) => (
            <li key={c.label} className="text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{c.label}</p>
              <p className="text-muted-foreground line-through decoration-red-300">{c.from}</p>
              <p className="font-semibold text-primary">{c.to}</p>
            </li>
          ))}
        </ul>
      </Card>

      {error && <ErrorNote message={error} />}
      {expired && <ErrorNote message="The 15-minute price hold has ended, so this price is no longer guaranteed. Request a new quote." />}

      <div className="space-y-2">
        <Button size="lg" variant={q.cancellation ? "destructive" : "accent"} className="h-auto min-h-14 w-full whitespace-normal py-3 text-base" onClick={confirm} loading={busy === "confirm"} disabled={expired || !online || busy !== null}>
          {cta}
        </Button>
        <Button size="lg" variant="outline" className="w-full" onClick={decline} loading={busy === "decline"} disabled={busy !== null}>Decline, no charge</Button>
      </div>
      <p className="text-center text-xs leading-5 text-muted-foreground">
        You are never charged automatically. Prototype: no real payment is taken.
        {manual && " Ops mode is manual, so your Captain approves this in the Captain Console."}
      </p>
    </div>
  );
}

/** Confirmed -> Captain applying -> Applied, with the Promise Lock and voucher results. */
function AfterConfirm({ er }: { er: EditRequest }) {
  const q = er.quote!;
  const applied = er.status === "applied";
  const now = useTicker(1000);
  const refund = q.cancellation?.refund_inr ?? (q.difference_inr < 0 ? -q.difference_inr : 0);
  const sinceApplied = er.applied_at ? now - Date.parse(er.applied_at) : 0;

  const steps = [
    { label: "You confirmed", done: true, at: er.accepted_at },
    { label: er.manual_review ? "Waiting for Captain approval" : "Captain Aastha is applying your change", done: applied, at: er.applied_at },
    { label: "Promise Lock and voucher updated", done: applied, at: er.applied_at },
  ];
  const refundSteps = [
    { label: "Refund requested", done: applied },
    { label: "Supplier confirmed", done: applied && sinceApplied > 8000 },
    { label: "Refund initiated to original payment method", done: applied && sinceApplied > 20000 },
    { label: "Credited (5 to 7 working days)", done: false },
  ];

  return (
    <div className="space-y-4">
      <Card className={cn("p-5", applied ? "border-teal-ink/30 bg-teal-wash" : "")}>
        <div className="flex items-center gap-3">
          <span className={cn("flex size-11 items-center justify-center rounded-full", applied ? "bg-teal text-ink shadow-glow" : "bg-teal-wash text-teal-ink")}>
            {applied ? <Check className="size-6" aria-hidden /> : <Hourglass className="size-5 animate-pulse" aria-hidden />}
          </span>
          <div>
            <p className="font-heading text-xl font-semibold text-primary">{applied ? "Change applied" : "Change confirmed"}</p>
            <p className="text-sm text-muted-foreground">{q.title}</p>
          </div>
        </div>

        <ol className="mt-4 space-y-2.5">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-2.5 text-sm">
              {s.done ? <Check className="size-4 shrink-0 text-teal-ink" aria-hidden /> : <CircleDashed className="size-4 shrink-0 animate-pulse text-teal-ink" aria-hidden />}
              <span className={s.done ? "text-primary" : "text-muted-foreground"}>{s.label}</span>
              {s.done && s.at && <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(s.at)}</span>}
            </li>
          ))}
        </ol>

        {er.payment_ref && (
          <p className="mt-4 rounded-xl bg-card/70 p-3 text-xs leading-5 text-muted-foreground">
            Reference {er.payment_ref}. {q.difference_inr > 0 ? `Demo payment of ${formatInr(q.difference_inr)}: no real money moved.` : q.difference_inr < 0 ? "Demo refund: no real money moved." : "No charge."}
          </p>
        )}
        {!applied && er.manual_review && (
          <p className="mt-3 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> Ops mode is manual: open the Captain Console in another tab and approve this request.</p>
        )}
      </Card>

      {applied && (
        <div className="grid gap-2">
          <Button asChild variant="default"><Link href="/promise-lock">See updated Promise Lock <ArrowRight /></Link></Button>
          <Button asChild variant="outline"><Link href="/vouchers">See vouchers</Link></Button>
        </div>
      )}

      {applied && refund > 0 && (
        <Card className="p-4">
          <p className="mb-3 font-heading text-base font-semibold text-primary">Refund tracker: {formatInr(refund)}</p>
          <ol className="space-y-2.5">
            {refundSteps.map((s) => (
              <li key={s.label} className="flex items-center gap-2.5 text-sm">
                {s.done ? <Check className="size-4 shrink-0 text-teal-ink" aria-hidden /> : <CircleDashed className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />}
                <span className={s.done ? "text-primary" : "text-muted-foreground"}>{s.label}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">Prototype: the refund steps are simulated and no real refund is issued.</p>
        </Card>
      )}
    </div>
  );
}

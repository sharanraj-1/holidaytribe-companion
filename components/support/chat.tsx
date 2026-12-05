"use client";

import Link from "next/link";
import { ArrowRight, Bot, CloudOff, Phone, User } from "lucide-react";
import { Avatar } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { SeverityBadge } from "./severity-badge";
import { SlaTimer } from "./sla-timer";
import { SpeakButton } from "./voice";
import { SEVERITY } from "@/lib/logic/severity";
import { formatClock } from "@/lib/time/dates";
import { cn, smsHref, telHref } from "@/lib/utils";
import { useCase, useCaptain, useTrip } from "@/lib/data/hooks";
import { useIsOnline } from "@/lib/state/stores";
import type { Message } from "@/lib/types";

/** Avni is teal (calm, trustworthy, the system). The human Captain stays gold (warm, personal). */
export function AvniAvatar({ size = 36 }: { size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal to-teal-deep text-ink ring-2 ring-card"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Bot style={{ width: size * 0.55, height: size * 0.55 }} />
    </span>
  );
}

export function ChatBubble({ m }: { m: Message }) {
  const people = useCaptain();
  const time = formatClock(m.created_at);

  if (m.sender_type === "system") {
    return (
      <div className="flex flex-col items-center gap-2">
        <p className="max-w-[88%] rounded-full bg-secondary px-4 py-1.5 text-center text-xs text-muted-foreground">{m.content}</p>
        {m.metadata.escalation?.case_id && <EscalationCard m={m} />}
      </div>
    );
  }

  if (m.sender_type === "traveller") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%]">
          <div className="rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[15px] leading-6 text-primary-foreground shadow-sm">
            <p className="whitespace-pre-line">{m.content}</p>
          </div>
          <p className="mt-1 text-right text-[11px] text-muted-foreground">
            {time}
            {!m.synced && <span className="ml-1.5 inline-flex items-center gap-0.5 font-semibold text-amber-700 dark:text-amber-300"><CloudOff className="size-3" aria-hidden /> Queued, not sent yet</span>}
          </p>
        </div>
      </div>
    );
  }

  const isCaptain = m.sender_type === "captain";
  const sev = m.metadata.severity;
  return (
    <div className="flex items-end gap-2.5">
      {isCaptain ? <Avatar name={people?.captain?.full_name ?? "Captain"} size={36} tone="gold" /> : <AvniAvatar />}
      <div className="max-w-[82%] space-y-2">
        <div className={cn("rounded-2xl rounded-bl-md px-4 py-2.5 text-[15px] leading-6 shadow-card", isCaptain ? "bg-gold-100 text-foreground" : "border border-teal-ink/20 bg-card text-foreground")}>
          <p className={cn("mb-0.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide", isCaptain ? "text-gold-700" : "text-teal-ink")}>
            {isCaptain ? <><User className="size-3" aria-hidden /> Captain {people?.captain?.full_name.split(" ")[0]}</> : <>Avni</>}
            {!isCaptain && sev !== undefined && <SeverityBadge severity={sev} className="!py-0 text-[10px]" />}
          </p>
          <p className="whitespace-pre-line">{m.content}</p>
          {m.metadata.local_only && <p className="mt-1.5 text-[11px] text-muted-foreground">Offline reply from your saved trip pack.</p>}
          {!!m.metadata.tools_used?.length && !m.metadata.local_only && (
            <p className="mt-1.5 text-[11px] text-muted-foreground">Checked: {m.metadata.tools_used.map((t) => t.replace(/_/g, " ")).join(", ")}</p>
          )}
        </div>
        {m.metadata.escalation?.case_id && <EscalationCard m={m} />}
        <div className="flex items-center gap-1.5">
          <p className="text-[11px] text-muted-foreground">{time}</p>
          {!isCaptain && <SpeakButton id={m.id} text={m.content} />}
        </div>
      </div>
    </div>
  );
}

/** Shown when Avni escalates a Sev 1 or Sev 2 issue to a human, with the live SLA timer. */
export function EscalationCard({ m }: { m: Message }) {
  const esc = m.metadata.escalation!;
  const c = useCase(esc.case_id ?? null);
  const trip = useTrip();
  const people = useCaptain();
  const online = useIsOnline();
  const severity = esc.severity;
  if (!trip) return null;
  const phone = people?.captain?.phone ?? trip.meta.support_phone_24x7;
  const needsFallback = esc.offline || !online || (c && !c.synced);

  return (
    <div className={cn("w-full space-y-3 rounded-2xl border-2 bg-card p-3.5", SEVERITY[severity].border)} role="group" aria-label="Escalated to a human">
      <div className="flex items-center justify-between">
        <SeverityBadge severity={severity} long />
        <span className="text-[11px] font-semibold text-muted-foreground">{SEVERITY[severity].firstResponse}</span>
      </div>
      {c ? <SlaTimer c={c} className="!p-3" /> : null}
      {needsFallback ? (
        <div className="grid gap-2">
          <Button asChild variant="sos" size="sm"><a href={telHref(trip.meta.support_phone_24x7)}><Phone /> Call 24x7: {trip.meta.support_phone_24x7}</a></Button>
          {severity === 1 && (
            <Button asChild variant="default" size="sm">
              <a href={smsHref(trip.meta.sos_sms_number, `${trip.meta.sos_sms_keyword} ${trip.booking_id}`)}>Send SOS SMS ({trip.meta.sos_sms_number})</a>
            </Button>
          )}
          <p className="text-[11px] leading-4 text-muted-foreground">Prototype: SMS is mocked. It would be sent to {trip.meta.sos_sms_number} as "{trip.meta.sos_sms_keyword} {trip.booking_id}".</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button asChild variant="soft" size="sm"><a href={telHref(phone)}><Phone /> Call Captain</a></Button>
          <Button asChild variant="default" size="sm"><Link href={`/case?id=${esc.case_id}`}>Track it <ArrowRight /></Link></Button>
        </div>
      )}
      {needsFallback && (
        <Button asChild variant="outline" size="sm" className="w-full"><Link href={`/case?id=${esc.case_id}`}>Open case tracker <ArrowRight /></Link></Button>
      )}
    </div>
  );
}

export function TypingBubble() {
  return (
    <div className="flex items-end gap-2.5" role="status" aria-label="Avni is typing">
      <AvniAvatar />
      <div className="flex gap-1 rounded-2xl rounded-bl-md border border-teal-ink/20 bg-card px-4 py-3.5 shadow-card">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-2 animate-bounce rounded-full bg-teal-ink" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </div>
    </div>
  );
}

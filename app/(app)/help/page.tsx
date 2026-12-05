"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, HandHelping, Send } from "lucide-react";
import { toast } from "sonner";
import { AvniAvatar, ChatBubble, TypingBubble } from "@/components/support/chat";
import { MicButton, SpeakButton, VoiceStatus } from "@/components/support/voice";
import { OfflineSosPanel } from "@/components/support/offline-sos-panel";
import { SeverityBadge } from "@/components/support/severity-badge";
import { PageHeader } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { handoverToCaptain, sendChatMessage } from "@/lib/data/actions";
import { useCases, useMessages, useTrip } from "@/lib/data/hooks";
import { useIsOnline } from "@/lib/state/stores";
import { useSpeechRecognition } from "@/lib/voice/speechRecognition";
import { stopSpeaking } from "@/lib/voice/speechSynthesis";
import { cn, errorMessage } from "@/lib/utils";

const STARTERS = [
  "My driver hasn't shown up at the airport",
  "We were given a different room than booked",
  "What time is my pickup tomorrow?",
  "Is dinner included on Day 6?",
];

/** SOS and support: Avni chat with severity triage, human escalation and offline fallback. */
export default function HelpPage() {
  const trip = useTrip();
  const messages = useMessages();
  const cases = useCases();
  const online = useIsOnline();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [handing, setHanding] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // Voice: dictate into the box, edit if needed, then send. Optional auto-send after a pause.
  const [autoSend, setAutoSend] = useState(false);
  const [autoSendPending, setAutoSendPending] = useState(false);
  const dictationBase = useRef("");
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendRef = useRef<(override?: string) => Promise<void>>(async () => {});
  const cancelAutoSend = () => {
    if (autoTimer.current) clearTimeout(autoTimer.current);
    autoTimer.current = null;
    setAutoSendPending(false);
  };
  const voice = useSpeechRecognition({
    lang: "en-IN",
    onTranscript: (heard) => setText([dictationBase.current, heard].filter(Boolean).join(" ")),
    onEnd: (finalText) => {
      if (!finalText || !autoSend) return;
      setAutoSendPending(true);
      autoTimer.current = setTimeout(() => {
        autoTimer.current = null;
        setAutoSendPending(false);
        void sendRef.current();
      }, 1500);
    },
    onError: (message) => toast.error(message),
  });
  const toggleMic = () => {
    if (voice.listening) return voice.stop();
    if (voice.supported === false) return void toast.error("Voice is not supported in this browser. You can still type your message.");
    if (!online) return void toast.warning("Voice requires an internet connection. You can still type your message.");
    stopSpeaking(); // do not let Avni talk over the microphone
    cancelAutoSend();
    dictationBase.current = text.trim();
    voice.start();
  };

  useEffect(() => {
    try {
      setAutoSend(localStorage.getItem("ht-voice-autosend") === "1");
    } catch {
      /* storage can be blocked; auto-send just stays off */
    }
    return () => {
      stopSpeaking();
      if (autoTimer.current) clearTimeout(autoTimer.current);
    };
  }, []);
  const changeAutoSend = (on: boolean) => {
    setAutoSend(on);
    if (!on) cancelAutoSend();
    try {
      localStorage.setItem("ht-voice-autosend", on ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setText(q);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages?.length, sending]);

  const send = async (override?: string) => {
    const body = (override ?? text).trim();
    if (!body || sending) return;
    cancelAutoSend();
    setSending(true);
    setText("");
    try {
      const out = await sendChatMessage(body);
      if (out.status === "queued") toast.warning(`${out.error}. Your message is saved and will send when you are back online.`);
    } catch (e) {
      setText(body);
      toast.error(`Message not sent: ${errorMessage(e)}`);
    } finally {
      setSending(false);
    }
  };

  const handover = async () => {
    setHanding(true);
    try {
      const out = await handoverToCaptain();
      if (out.queued) toast.warning("Saved on your phone. It will reach your Captain when you reconnect.");
      else toast.success(out.message);
    } catch (e) {
      toast.error(`Could not hand over: ${errorMessage(e)}`);
    } finally {
      setHanding(false);
    }
  };

  sendRef.current = send;

  if (!trip || !messages || !cases) return <div className="space-y-3 p-4"><Skeleton className="h-16" /><Skeleton className="h-40" /></div>;

  const open = cases.filter((c) => c.status !== "resolved" && c.status !== "closed");
  const lastAvni = [...messages].reverse().find((m) => m.sender_type === "avni");
  const chips = lastAvni?.metadata.quick_replies ?? [];
  const greeting = `Hi ${trip.meta.traveller_names[0].split(" ")[0]}, I am Avni. I can answer questions from your trip, and if something goes wrong I will get a human on it straight away. What do you need?`;

  return (
    <div className="flex min-h-[calc(100dvh-8.5rem)] flex-col">
      <PageHeader
        title="Avni"
        subtitle="Your travel companion. A human Captain is always behind her."
        back={false}
        right={<AvniAvatar size={44} />}
      />

      <div className="flex-1 space-y-4 px-4 pb-4">
        {!online && <OfflineSosPanel className="mb-2" />}

        {open.length > 0 && (
          <div className="space-y-2">
            {open.slice(0, 3).map((c) => (
              <Link key={c.id} href={`/case?id=${c.id}`} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-card">
                <SeverityBadge severity={c.severity} />
                <p className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{c.title}</p>
                <span className="flex items-center text-xs font-semibold text-teal-ink">Track <ChevronRight className="size-3.5" aria-hidden /></span>
              </Link>
            ))}
          </div>
        )}

        <div className="space-y-4" aria-live="polite">
          <div className="flex items-end gap-2.5">
            <AvniAvatar />
            <div className="max-w-[82%] rounded-2xl rounded-bl-md border border-teal-ink/20 bg-card px-4 py-2.5 text-[15px] leading-6 shadow-card">
              <p className="mb-0.5 text-[11px] font-bold uppercase tracking-wide text-teal-ink">Avni</p>
              <p>{greeting}</p>
              <div className="-mb-1 mt-1 flex justify-end"><SpeakButton id="avni-greeting" text={greeting} /></div>
            </div>
          </div>

          {messages.map((m) => (
            <ChatBubble key={m.id} m={m} />
          ))}
          {sending && <TypingBubble />}

          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2 pl-[46px]">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)} disabled={sending} className="rounded-full border border-teal-ink/30 bg-teal-wash px-3.5 py-2 text-left text-sm font-medium text-primary transition active:scale-[0.98] disabled:opacity-50">
                  {s}
                </button>
              ))}
            </div>
          )}

          {chips.length > 0 && !sending && (
            <div className="flex flex-wrap gap-2 pl-[46px]">
              {chips.map((c) =>
                /hand over/i.test(c) ? (
                  <button key={c} onClick={handover} disabled={handing} className="rounded-full border border-gold/60 bg-gold-50 px-3.5 py-2 text-sm font-medium text-primary disabled:opacity-50">{c}</button>
                ) : (
                  <button key={c} onClick={() => send(c)} className="rounded-full border border-teal-ink/30 bg-teal-wash px-3.5 py-2 text-sm font-medium text-primary transition active:scale-[0.98]">{c}</button>
                ),
              )}
            </div>
          )}
          <div ref={endRef} className="scroll-mb-[220px]" />
        </div>
      </div>

      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 border-t border-border/70 bg-background/95 px-4 py-3 backdrop-blur">
        <div className="mb-2 flex items-center justify-between">
          <button onClick={handover} disabled={handing} className="flex items-center gap-1.5 text-xs font-semibold text-gold-700 disabled:opacity-50">
            <HandHelping className="size-4" aria-hidden /> {handing ? "Handing over..." : "Talk to a human"}
          </button>
          <p className="text-[11px] text-muted-foreground">{online ? "Avni replies in a few seconds" : "Offline: messages queue and send later"}</p>
        </div>
        <VoiceStatus supported={voice.supported} listening={voice.listening} offline={!online} autoSendPending={autoSendPending} onCancelAutoSend={cancelAutoSend} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="flex items-end gap-2"
        >
          <MicButton supported={voice.supported} listening={voice.listening} offline={!online} onToggle={toggleMic} />
          <label htmlFor="chat-input" className="sr-only">Message Avni</label>
          <textarea
            id="chat-input"
            value={text}
            onChange={(e) => {
              cancelAutoSend(); // typing means the traveller wants to edit, so do not auto-send
              setText(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={text.length > 30 ? Math.min(4, Math.ceil(text.length / 30)) : 1}
            placeholder={online ? "Message Avni" : "Offline: we will send it later"}
            className={cn("max-h-32 min-h-[48px] flex-1 resize-none rounded-2xl border border-input bg-card px-4 py-3 text-base shadow-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-0")}
          />
          {/* Sending is the traveller's own action, so it gets the lime brand colour; Avni's side of the thread is teal */}
          <Button type="submit" size="icon" variant="accent" className="size-12 shrink-0 rounded-full" disabled={!text.trim() || sending} aria-label="Send message">
            <Send />
          </Button>
        </form>
        {voice.supported && (
          <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-[11px] text-muted-foreground">
            <input type="checkbox" checked={autoSend} onChange={(e) => changeAutoSend(e.target.checked)} className="size-3.5 accent-teal-deep dark:accent-teal" />
            Send automatically after I stop speaking
          </label>
        )}
      </div>
    </div>
  );
}

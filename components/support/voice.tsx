"use client";

import { Mic, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { toggleSpeak, useSpeakingId, useTtsSupported } from "@/lib/voice/speechSynthesis";
import { cn } from "@/lib/utils";

/**
 * Microphone button for the chat input. Stays visible when voice cannot be used (unsupported browser
 * or offline) and says why, instead of disappearing or doing nothing. While listening it pulses.
 */
export function MicButton({
  supported,
  listening,
  offline,
  onToggle,
}: {
  supported: boolean | null;
  listening: boolean;
  offline: boolean;
  onToggle: () => void;
}) {
  const unavailable = supported === false || (offline && !listening);
  const label = listening
    ? "Stop listening"
    : supported === false
      ? "Voice not supported in this browser"
      : offline
        ? "Voice requires an internet connection"
        : "Speak your message";
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-pressed={listening}
      // aria-disabled (not disabled) so a tap still explains why voice is unavailable
      aria-disabled={unavailable || undefined}
      title={label}
      className={cn(
        "relative flex size-12 shrink-0 items-center justify-center rounded-full border transition active:scale-95",
        // Recording is teal, not lime: calmer than a flashing brand colour while someone is speaking, and the glow shadow is already teal
        listening ? "border-transparent bg-teal text-ink shadow-glow" : "border-input bg-card text-foreground hover:bg-secondary",
        unavailable && "opacity-50",
      )}
    >
      {listening && <span className="absolute inset-0 animate-pulse-ring rounded-full bg-teal/60" aria-hidden />}
      {listening ? <Square className="relative size-4 fill-current" aria-hidden /> : <Mic className="relative size-5" aria-hidden />}
    </button>
  );
}

/** Strip above the input that shows what the mic is doing, or why it cannot be used. */
export function VoiceStatus({
  supported,
  listening,
  offline,
  autoSendPending,
  onCancelAutoSend,
}: {
  supported: boolean | null;
  listening: boolean;
  offline: boolean;
  autoSendPending: boolean;
  onCancelAutoSend: () => void;
}) {
  if (listening) {
    return (
      <p role="status" className="mb-2 flex items-center gap-2 rounded-xl bg-teal-wash px-3 py-2 text-xs font-semibold text-foreground ring-1 ring-inset ring-teal-ink/25">
        <span className="flex items-end gap-0.5" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="w-0.5 animate-bounce rounded-full bg-teal-ink" style={{ height: 6 + ((i * 5) % 9), animationDelay: `${i * 120}ms` }} />
          ))}
        </span>
        Listening. Speak now, then pause when you are done.
      </p>
    );
  }
  if (autoSendPending) {
    return (
      <p role="status" className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2 text-xs text-foreground">
        <span>Sending in a moment. Edit the text to change it.</span>
        <button type="button" onClick={onCancelAutoSend} className="font-semibold text-teal-ink underline-offset-2 hover:underline">
          Cancel
        </button>
      </p>
    );
  }
  if (supported === false) {
    return (
      <p role="status" className="mb-2 rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
        Voice not supported in this browser. You can still type your message.
      </p>
    );
  }
  if (supported && offline) {
    return (
      <p role="status" className="mb-2 rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
        Voice requires an internet connection. You can still type your message.
      </p>
    );
  }
  return null;
}

/** Small speaker on Avni's bubbles: tap to hear the reply read aloud, tap again to stop. Hidden if the browser has no text to speech. */
export function SpeakButton({ id, text }: { id: string; text: string }) {
  const supported = useTtsSupported();
  const speakingId = useSpeakingId();
  if (!supported) return null;
  const speaking = speakingId === id;
  return (
    <button
      type="button"
      onClick={() => toggleSpeak(id, text, (m) => toast.error(m))}
      aria-label={speaking ? "Stop reading aloud" : "Read this reply aloud"}
      aria-pressed={speaking}
      title={speaking ? "Stop reading aloud" : "Read aloud"}
      className={cn(
        "flex size-7 items-center justify-center rounded-full transition active:scale-90",
        speaking ? "bg-teal text-ink" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
      )}
    >
      {speaking ? <Square className="size-3 fill-current" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
    </button>
  );
}

"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Read-aloud for Avni's replies using the browser's built-in SpeechSynthesis API (text to speech).
 * Free, no API key. Most browsers ship offline voices, so this usually works with no signal, but a
 * few "network" voices (some Chrome ones) need a connection and will report an error.
 */
let speakingId: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function ttsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

/** Which message is being read aloud right now (only one at a time), or null. */
export function useSpeakingId(): string | null {
  return useSyncExternalStore(subscribe, () => speakingId, () => null);
}

/** null until mounted, so server and first client render agree. */
export function useTtsSupported(): boolean | null {
  const [s, setS] = useState<boolean | null>(null);
  useEffect(() => setS(ttsSupported()), []);
  return s;
}

/** Strip the light formatting Avni uses so it is not read out ("asterisk asterisk"). */
export function speakableText(text: string): string {
  return text
    .replace(/[*_`#>]/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, ", ")
    .replace(/\s{2,}/g, " ")
    .replace(/([.!?])\s*\./g, "$1")
    .trim();
}

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === "en-IN") ?? voices.find((v) => v.lang.startsWith("en-")) ?? undefined;
}

export function stopSpeaking(): void {
  if (!ttsSupported()) return;
  window.speechSynthesis.cancel();
  if (speakingId !== null) {
    speakingId = null;
    emit();
  }
}

/** Tap once to read `text` aloud, tap again to stop. Errors are reported through onError, never swallowed. */
export function toggleSpeak(id: string, text: string, onError: (message: string) => void): void {
  if (!ttsSupported()) return onError("Read aloud is not supported in this browser.");
  if (speakingId === id) return stopSpeaking();
  window.speechSynthesis.cancel();

  const u = new SpeechSynthesisUtterance(speakableText(text));
  u.lang = "en-IN";
  const voice = pickVoice();
  if (voice) u.voice = voice;
  u.rate = 1;

  const clear = () => {
    if (speakingId === id) {
      speakingId = null;
      emit();
    }
  };
  u.onend = clear;
  u.onerror = (e) => {
    clear();
    // "canceled" and "interrupted" just mean we stopped or replaced it
    if (e.error !== "canceled" && e.error !== "interrupted") {
      onError(
        typeof navigator !== "undefined" && !navigator.onLine
          ? "Voice requires an internet connection for this voice. Try again when you are back online."
          : `Could not read this aloud (${e.error}).`,
      );
    }
  };

  speakingId = id;
  emit();
  window.speechSynthesis.speak(u);
}

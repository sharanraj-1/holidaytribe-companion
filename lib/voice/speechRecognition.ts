"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Voice input on top of the browser's built-in Web Speech API (SpeechRecognition). Free, no API key,
 * nothing leaves the app except what the browser itself sends to its speech service (Chrome and Edge
 * stream audio to their own servers, so it needs a connection; Safari support is partial and Firefox
 * has none). Types are declared locally because lib.dom does not ship them in every TypeScript version.
 */
interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: RecognitionAlternative;
}
interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [index: number]: RecognitionResult };
}
interface RecognitionErrorEvent {
  readonly error: string;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Plain-language messages for each error the API can raise. Nothing fails silently. */
export function recognitionErrorMessage(code: string): string | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow the microphone for this site in your browser settings, then try again.";
    case "no-speech":
      return "I did not hear anything. Tap the mic and try again.";
    case "audio-capture":
      return "No microphone was found on this device.";
    case "network":
      return "Voice needs an internet connection. Type your message instead.";
    case "language-not-supported":
      return "This browser cannot recognise that language for voice input.";
    case "aborted":
      return null; // we stopped it ourselves
    default:
      return `Voice input stopped (${code}). Please try again or type your message.`;
  }
}

export interface UseSpeechRecognition {
  /** null until the first client render, so the UI does not flash "unsupported" during hydration */
  supported: boolean | null;
  listening: boolean;
  start: () => void;
  stop: () => void;
}

export function useSpeechRecognition(opts: {
  lang?: string;
  /** Called as words arrive. `text` is everything heard in this dictation so far. */
  onTranscript: (text: string, isFinal: boolean) => void;
  /** Called once when listening ends. `finalText` is empty if nothing was understood. */
  onEnd?: (finalText: string) => void;
  onError: (message: string) => void;
}): UseSpeechRecognition {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const recRef = useRef<Recognition | null>(null);
  const finalRef = useRef("");
  const cbRef = useRef(opts);
  cbRef.current = opts;

  useEffect(() => {
    setSupported(getCtor() !== null);
    return () => recRef.current?.abort();
  }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) return cbRef.current.onError("Voice is not supported in this browser.");
    if (recRef.current) return;
    const rec = new Ctor();
    rec.lang = cbRef.current.lang ?? "en-IN";
    rec.continuous = false; // stops by itself after a pause in speech
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    finalRef.current = "";

    rec.onstart = () => setListening(true);
    rec.onresult = (e) => {
      let finalText = "";
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        const chunk = r[0]?.transcript ?? "";
        if (r.isFinal) finalText += chunk;
        else interim += chunk;
      }
      finalRef.current = finalText.trim();
      cbRef.current.onTranscript((finalText + interim).trim(), interim === "");
    };
    rec.onerror = (e) => {
      const msg = recognitionErrorMessage(e.error);
      if (msg) cbRef.current.onError(msg);
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
      cbRef.current.onEnd?.(finalRef.current);
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch (err) {
      recRef.current = null;
      setListening(false);
      cbRef.current.onError(`Could not start voice input: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, []);

  const stop = useCallback(() => recRef.current?.stop(), []);

  return { supported, listening, start, stop };
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Download, Film, Music2, Pause, Play, RotateCcw, Share2, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { toast } from "sonner";
import { ErrorNote } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { saveRequest } from "@/lib/data/requestActions";
import {
  REEL_MUSIC,
  REEL_STYLES,
  ReelPlayer,
  exportReelVideo,
  exportSupported,
  loadSources,
  loadWatermark,
  reelFontFamily,
  type ReelSource,
} from "@/lib/memories/reel";
import { getDb } from "@/lib/offline/db";
import { formatDateRange, formatDay } from "@/lib/time/dates";
import { cn, errorMessage, nowIso, uuid } from "@/lib/utils";
import type { DayCard, MemoryItem, ReelMusic, ReelRecord, ReelStyle, Trip } from "@/lib/types";

export interface ReelScope {
  /** null = the full trip */
  day: number | null;
  items: MemoryItem[];
}

type Stage = "setup" | "creating" | "result";

const CREATING_STEPS = ["Picking your best moments", "Matching the beat", "Adding titles and transitions", "Adding the Holiday Tribe touch", "Rendering your reel"];
const MIN_CREATE_MS = 5000;

function trunc(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}

/** Everything the player needs, derived from the trip and the chosen items. */
function buildOptions(trip: Trip, cards: DayCard[], scope: ReelScope, style: ReelStyle, music: ReelMusic) {
  const card = scope.day ? cards.find((c) => c.day_number === scope.day) : undefined;
  const captions: Record<string, string> = {};
  for (const mem of scope.items) {
    const dc = cards.find((c) => c.day_number === mem.day_number);
    captions[mem.id] = `Day ${mem.day_number}${dc ? ` · ${trunc(dc.title, 24)}` : ""}`;
  }
  return {
    style,
    music,
    title: card ? `Day ${card.day_number}: ${card.title}` : trip.title,
    subtitle: card ? formatDay(card.date, { weekday: "long", day: "numeric", month: "long" }) : trip.destination,
    dateLine: card ? trip.title : formatDateRange(trip.start_date, trip.end_date),
    captions,
  };
}

export function ReelStudio({
  open,
  onClose,
  trip,
  cards,
  scope,
  existing,
}: {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  cards: DayCard[];
  scope: ReelScope;
  /** open a saved reel straight to the player */
  existing?: ReelRecord;
}) {
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="max-h-[96dvh]" hideClose>
        {open && <StudioBody key={existing?.id ?? "new"} trip={trip} cards={cards} scope={scope} existing={existing} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function StudioBody({ trip, cards, scope, existing, onClose }: { trip: Trip; cards: DayCard[]; scope: ReelScope; existing?: ReelRecord; onClose: () => void }) {
  const [stage, setStage] = useState<Stage>(existing ? "creating" : "setup");
  const [style, setStyle] = useState<ReelStyle>(existing?.style ?? "cinematic");
  const [music, setMusic] = useState<ReelMusic>(existing?.music ?? "upbeat");
  const [loaded, setLoaded] = useState<ReelSource[] | null>(null);
  const [options, setOptions] = useState<ReturnType<typeof buildOptions> | null>(null);
  const [skipped, setSkipped] = useState<{ name: string; reason: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reelId, setReelId] = useState<string | null>(existing?.id ?? null);
  const [cached, setCached] = useState<{ blob: Blob; mime: string } | null>(existing?.video_blob ? { blob: existing.video_blob, mime: existing.video_blob.type } : null);
  const sourcesRef = useRef<ReelSource[] | null>(null);

  // Sources are disposed by this owner only (never by the player), so React StrictMode's
  // mount/unmount/mount in development cannot close images the player is still using.
  const disposeSources = () => {
    sourcesRef.current?.forEach((s) => s.dispose());
    sourcesRef.current = null;
  };
  useEffect(() => () => disposeSources(), []);

  const create = async (opts?: { instant?: boolean; cancelled?: () => boolean }) => {
    setError(null);
    setStage("creating");
    disposeSources();
    setLoaded(null);
    const started = Date.now();
    try {
      const res = await loadSources(scope.items, style);
      if (opts?.cancelled?.()) return res.sources.forEach((s) => s.dispose());
      if (res.sources.length === 0) throw new Error("None of the selected photos or videos could be opened.");
      // The 5 second "creating" moment is theatre; the loading above is real. Never skip a failure.
      if (!opts?.instant) await new Promise((r) => setTimeout(r, Math.max(0, MIN_CREATE_MS - (Date.now() - started))));
      if (opts?.cancelled?.()) return res.sources.forEach((s) => s.dispose());
      sourcesRef.current = res.sources;
      setOptions(buildOptions(trip, cards, scope, style, music));
      setLoaded(res.sources);
      setSkipped(res.skipped);
      if (!existing) {
        const id = reelId ?? uuid();
        const rec: ReelRecord = {
          id,
          trip_id: trip.id,
          day_number: scope.day,
          title: buildOptions(trip, cards, scope, style, music).title,
          style,
          music,
          memory_ids: scope.items.map((m) => m.id),
          created_at: nowIso(),
        };
        await getDb().reels.put(rec);
        setReelId(id);
        setCached(null);
      }
      setStage("result");
    } catch (e) {
      setError(errorMessage(e));
      setStage("setup");
    }
  };

  // Opening a saved reel: load straight away, no waiting animation
  useEffect(() => {
    if (!existing) return;
    let cancelled = false;
    void create({ instant: true, cancelled: () => cancelled });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per opened reel
  }, []);

  const label = scope.day ? `Day ${scope.day} reel` : "Full trip reel";

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <SheetTitle>{stage === "result" ? "Your reel is ready" : stage === "creating" ? "Creating your reel" : `Create ${label}`}</SheetTitle>
          <SheetDescription>
            {scope.items.length} {scope.items.length === 1 ? "memory" : "memories"} · {scope.day ? `Day ${scope.day}` : "whole trip"}
            {scope.items.length > 12 && " · the first 12 are used"}
          </SheetDescription>
        </div>
        <button onClick={onClose} className="-mr-1 rounded-full p-2 text-muted-foreground hover:bg-secondary" aria-label="Close">
          <X className="size-5" />
        </button>
      </div>

      {stage === "setup" && (
        <div className="mt-4 space-y-5">
          {error && <ErrorNote message={`Could not make the reel: ${error}`} />}
          <fieldset>
            <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-primary"><Film className="size-4 text-teal-ink" aria-hidden /> Style</legend>
            <div className="grid grid-cols-2 gap-2" role="radiogroup">
              {(Object.keys(REEL_STYLES) as ReelStyle[]).map((k) => (
                <Choice key={k} on={style === k} onClick={() => setStyle(k)} title={REEL_STYLES[k].label} body={REEL_STYLES[k].tagline} />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-primary"><Music2 className="size-4 text-teal-ink" aria-hidden /> Music mood</legend>
            <div className="grid grid-cols-2 gap-2" role="radiogroup">
              {(Object.keys(REEL_MUSIC) as ReelMusic[]).map((k) => (
                <Choice key={k} on={music === k} onClick={() => setMusic(k)} title={REEL_MUSIC[k].label} body={REEL_MUSIC[k].tagline} />
              ))}
            </div>
          </fieldset>
          <Button size="lg" variant="accent" className="w-full" onClick={() => void create()}>
            <Sparkles /> Create my reel
          </Button>
        </div>
      )}

      {stage === "creating" && <Creating instant={Boolean(existing)} />}

      {stage === "result" && loaded && options && (
        <ResultView
          key={`${style}-${music}-${reelId}`}
          sources={loaded}
          options={options}
          items={scope.items}
          reelId={reelId}
          scope={scope}
          trip={trip}
          cached={cached}
          setCached={setCached}
          skipped={skipped}
          onAnother={() => setStage("setup")}
        />
      )}
    </div>
  );
}

function Choice({ on, onClick, title, body }: { on: boolean; onClick: () => void; title: string; body: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn("rounded-2xl border-2 p-3 text-left transition active:scale-[0.98]", on ? "border-teal-ink bg-teal-wash" : "border-border bg-card hover:border-teal-ink/40")}
    >
      <span className="flex items-center justify-between">
        <span className="font-heading text-sm font-semibold text-primary">{title}</span>
        {on && <Check className="size-4 text-teal-ink" aria-hidden />}
      </span>
      <span className="mt-0.5 block text-xs leading-4 text-muted-foreground">{body}</span>
    </button>
  );
}

/** The waiting moment: real loading, shown over at least five seconds. */
function Creating({ instant }: { instant: boolean }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const t = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - t), 100);
    return () => clearInterval(id);
  }, []);
  const pct = instant ? 60 : Math.min(97, (elapsed / MIN_CREATE_MS) * 100);
  const step = Math.min(CREATING_STEPS.length - 1, Math.floor(elapsed / (MIN_CREATE_MS / CREATING_STEPS.length)));
  return (
    <div className="py-10 text-center" role="status" aria-live="polite">
      <div className="relative mx-auto flex size-24 items-center justify-center">
        {/* Calm teal halo first, a lime echo behind it: the brand gradient, in motion. The disc itself is the lime brand moment. */}
        <span className="absolute inset-0 animate-pulse-ring rounded-full bg-teal/40" aria-hidden />
        <span className="absolute inset-2 animate-pulse-ring rounded-full bg-lime/25 [animation-delay:0.6s]" aria-hidden />
        <span className="relative flex size-16 items-center justify-center rounded-full bg-ink text-lime shadow-lift"><Film className="size-7" aria-hidden /></span>
      </div>
      <p className="mt-6 font-heading text-lg font-semibold text-primary">{instant ? "Opening your reel" : CREATING_STEPS[step]}</p>
      <p className="mt-1 text-xs text-muted-foreground">Everything stays on this phone.</p>
      <Progress value={pct} className="mx-auto mt-5 max-w-[260px] bg-muted" label="Creating your reel" />
    </div>
  );
}

function ResultView({
  sources,
  options,
  items,
  reelId,
  scope,
  trip,
  cached,
  setCached,
  skipped,
  onAnother,
}: {
  sources: ReelSource[];
  options: ReturnType<typeof buildOptions>;
  items: MemoryItem[];
  reelId: string | null;
  scope: ReelScope;
  trip: Trip;
  cached: { blob: Blob; mime: string } | null;
  setCached: (c: { blob: Blob; mime: string } | null) => void;
  skipped: { name: string; reason: string }[];
  onAnother: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<ReelPlayer | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [muted, setMuted] = useState(false);
  const [exporting, setExporting] = useState<number | null>(null);
  const [proSaved, setProSaved] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const canExport = useMemo(() => exportSupported(), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let player: ReelPlayer | null = null;
    void Promise.all([loadWatermark(), document.fonts?.ready]).then(([watermark]) => {
      if (cancelled) return;
      player = new ReelPlayer(canvas, sources, { ...options, watermark, fontFamily: reelFontFamily() });
      player.onTick = (t, total) => setProgress(t / total);
      player.onEnd = () => setPlaying(false);
      playerRef.current = player;
    });
    return () => {
      cancelled = true;
      player?.pause();
      playerRef.current = null;
      void audioRef.current?.close();
      audioRef.current = null;
    };
  }, [sources, options]);

  const toggle = () => {
    const p = playerRef.current;
    if (!p) return;
    if (p.playing) {
      p.pause();
      setPlaying(false);
      return;
    }
    if (!audioRef.current) {
      const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        const ctx = new AudioCtor();
        audioRef.current = ctx;
        p.setAudio({ ctx, destination: ctx.destination });
      }
    }
    p.setMuted(muted);
    p.play();
    setPlaying(true);
  };

  const restart = () => {
    const p = playerRef.current;
    if (!p) return;
    p.restart();
    setProgress(0);
    toggle();
  };

  const fileName = `holiday-tribe-${scope.day ? `day-${scope.day}` : "trip"}-reel`;

  /** Make the video file once, then reuse it for both Download and Share. */
  const ensureFile = async (): Promise<{ blob: Blob; mime: string } | null> => {
    if (cached) return cached;
    playerRef.current?.pause();
    setPlaying(false);
    const ctl = new AbortController();
    abortRef.current = ctl;
    setExporting(0);
    try {
      const res = await exportReelVideo({ items, opts: options, onProgress: setExporting, signal: ctl.signal });
      const file = { blob: res.blob, mime: res.mime };
      setCached(file);
      if (reelId) await getDb().reels.update(reelId, { video_blob: res.blob });
      if (res.skipped.length > 0) toast.warning(`${res.skipped.length} item${res.skipped.length === 1 ? "" : "s"} could not be included in the video.`);
      return file;
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(`Could not save the reel: ${errorMessage(e)}`);
      return null;
    } finally {
      setExporting(null);
      abortRef.current = null;
    }
  };

  const extFor = (mime: string) => (mime.includes("mp4") ? "mp4" : "webm");

  const download = async () => {
    const file = await ensureFile();
    if (!file) return;
    const url = URL.createObjectURL(file.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}.${extFor(file.mime)}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    toast.success("Reel saved to your downloads.");
  };

  const share = async () => {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (!nav.share) return void toast.error("Sharing is not supported in this browser. Download the reel and share it from your gallery.");
    const file = await ensureFile();
    if (!file) return;
    const f = new File([file.blob], `${fileName}.${extFor(file.mime)}`, { type: file.mime });
    if (nav.canShare && !nav.canShare({ files: [f] })) return void toast.error("This browser cannot share video files. Download the reel instead.");
    try {
      await nav.share({ files: [f], title: options.title, text: `${options.title} with Holiday Tribe` });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(`Could not share: ${errorMessage(e)}`);
    }
  };

  const requestPro = async () => {
    try {
      await saveRequest({
        type: "pro_reel",
        ref: `pro-reel-${reelId ?? uuid()}`,
        title: `Pro HD reel: ${options.title}`,
        day_number: scope.day,
        details: { style: options.style, music: options.music, clips: items.length, trip: trip.booking_id },
      });
      setProSaved(true);
    } catch (e) {
      toast.error(`Could not save your request: ${errorMessage(e)}`);
    }
  };

  return (
    <div className="mt-3">
      {/* The controls sit under the video, not on it, so they never cover the watermark or captions */}
      <div className="mx-auto w-[calc(min(56dvh,520px)*0.5625)]">
        <div className="relative aspect-[9/16] w-full overflow-hidden rounded-2xl bg-ink shadow-lift">
          <canvas ref={canvasRef} className="size-full" role="img" aria-label={`Preview of your reel: ${options.title}`} />
          {!playing && exporting === null && (
            <button onClick={toggle} className="absolute inset-0 flex items-center justify-center bg-black/25" aria-label={progress > 0 && progress < 1 ? "Resume reel" : "Play reel"}>
              <span className="flex size-16 items-center justify-center rounded-full bg-white/90 text-ink shadow-lift transition active:scale-95"><Play className="ml-1 size-7 fill-current" aria-hidden /></span>
            </button>
          )}
        </div>
        <div className="mt-2 flex items-center gap-1.5 rounded-full bg-secondary px-2 py-1">
          <button onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="rounded-full p-1.5 hover:bg-black/10 dark:hover:bg-white/10">
            {playing ? <Pause className="size-4 fill-current" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}
          </button>
          <button onClick={restart} aria-label="Replay from the start" className="rounded-full p-1.5 hover:bg-black/10 dark:hover:bg-white/10"><RotateCcw className="size-4" aria-hidden /></button>
          <div className="mx-1 h-1.5 flex-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/15" role="progressbar" aria-label="Reel progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <div className="h-full rounded-full bg-gradient-to-r from-teal to-lime" style={{ width: `${progress * 100}%` }} />
          </div>
          <button
            onClick={() => {
              setMuted((m) => !m);
              playerRef.current?.setMuted(!muted);
            }}
            aria-label={muted ? "Turn sound on" : "Mute"}
            aria-pressed={muted}
            className="rounded-full p-1.5 hover:bg-black/10 dark:hover:bg-white/10"
          >
            {muted ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
          </button>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {REEL_STYLES[options.style].label} · {REEL_MUSIC[options.music].label} music · Holiday Tribe watermark included
      </p>

      {skipped.length > 0 && (
        <div className="mt-3">
          <ErrorNote message={`${skipped.length} item${skipped.length === 1 ? " was" : "s were"} left out: ${skipped.map((s) => `${s.name} (${s.reason})`).join("; ")}`} />
        </div>
      )}

      {exporting !== null ? (
        <div className="mt-3 rounded-2xl border border-border bg-card p-3" role="status" aria-live="polite">
          <p className="text-sm font-semibold text-primary">Saving your reel... {Math.round(exporting * 100)}%</p>
          <p className="text-xs text-muted-foreground">It records in real time, so keep this screen open.</p>
          <Progress value={exporting * 100} className="mt-2 bg-muted" label="Saving the reel" />
          <Button variant="ghost" size="xs" className="mt-2" onClick={() => abortRef.current?.abort()}>Cancel</Button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="accent" onClick={() => void download()} disabled={!canExport && !cached}>
            <Download /> Download reel
          </Button>
          <Button variant="outline" onClick={() => void share()} disabled={!canExport && !cached}>
            <Share2 /> Share
          </Button>
        </div>
      )}
      {!canExport && !cached && <p className="mt-2 text-xs text-muted-foreground">This browser cannot save video files. Open the app in Chrome or Edge to download, or screen-record the preview.</p>}

      <div className="mt-4 rounded-2xl border border-gold/60 bg-gold-50 p-3.5">
        <p className="flex items-center gap-1.5 font-heading text-sm font-semibold text-primary"><Sparkles className="size-4 text-gold-700" aria-hidden /> Want it professionally edited?</p>
        {proSaved ? (
          <p className="mt-1 text-xs leading-5 text-foreground/85">
            Request saved. Your full HD reel will be ready in 24 hours. Prototype: saved on this phone only, so no editor has been assigned and nothing is charged.
          </p>
        ) : (
          <>
            <p className="mt-1 text-xs leading-5 text-foreground/85">Your full HD reel will be ready in 24 hours, cut by our team with licensed music.</p>
            <Button variant="gold" size="xs" className="mt-2" onClick={() => void requestPro()}>Request the HD edit</Button>
          </>
        )}
      </div>

      <Button variant="ghost" className="mt-2 w-full" onClick={onAnother}>Try another style or music</Button>
    </div>
  );
}

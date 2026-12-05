/**
 * Trip reel engine. Everything runs in the browser, with no server and no API key:
 *  - a canvas draws the slideshow (ken-burns zoom, transitions, captions, Holiday Tribe watermark),
 *  - WebAudio synthesises a short backing track for the chosen mood,
 *  - MediaRecorder records the canvas and the music into a real video file for Download and Share.
 * It is a slideshow, not a video editor: no beat detection, trimming or colour grading beyond a CSS filter.
 */
import type { MemoryItem, ReelMusic, ReelStyle } from "@/lib/types";

export const REEL_W = 720;
export const REEL_H = 1280;

interface StyleSpec {
  label: string;
  tagline: string;
  slideS: number;
  fadeS: number;
  transition: "fade" | "push" | "dip";
  bars: boolean;
  filter: string;
  zoom: number;
}

export const REEL_STYLES: Record<ReelStyle, StyleSpec> = {
  cinematic: { label: "Cinematic", tagline: "Letterbox, slow zoom, warm tones", slideS: 3.2, fadeS: 0.9, transition: "fade", bars: true, filter: "contrast(1.08) saturate(1.1) sepia(0.12)", zoom: 0.14 },
  fun: { label: "Fun and energetic", tagline: "Quick cuts and punchy zooms", slideS: 1.6, fadeS: 0.28, transition: "push", bars: false, filter: "saturate(1.35) contrast(1.05) brightness(1.04)", zoom: 0.1 },
  peaceful: { label: "Peaceful and scenic", tagline: "Long, gentle and airy", slideS: 3.8, fadeS: 1.2, transition: "fade", bars: false, filter: "brightness(1.05) saturate(0.95) contrast(0.96)", zoom: 0.08 },
  classic: { label: "Classic", tagline: "Simple fades, timeless", slideS: 2.8, fadeS: 0.6, transition: "dip", bars: false, filter: "none", zoom: 0.05 },
};

export const REEL_MUSIC: Record<ReelMusic, { label: string; tagline: string }> = {
  upbeat: { label: "Upbeat", tagline: "Bright and bouncy" },
  romantic: { label: "Romantic", tagline: "Slow and warm" },
  adventure: { label: "Adventure", tagline: "Driving and bold" },
  chill: { label: "Chill", tagline: "Laid-back beats" },
};

export const MAX_REEL_CLIPS = 12;

// ---------------------------------------------------------------- sources
export interface ReelSource {
  /** the MemoryItem id this came from */
  id: string;
  kind: "photo" | "video";
  name: string;
  w: number;
  h: number;
  /** seconds this clip is on screen */
  durationS: number;
  drawable: CanvasImageSource;
  video?: HTMLVideoElement;
  dispose: () => void;
}

export interface LoadedSources {
  sources: ReelSource[];
  skipped: { name: string; reason: string }[];
}

function loadVideo(item: MemoryItem): Promise<ReelSource> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(item.blob);
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    const fail = (reason: string) => {
      URL.revokeObjectURL(url);
      reject(new Error(reason));
    };
    const timer = setTimeout(() => fail("The video took too long to load."), 12_000);
    v.onerror = () => {
      clearTimeout(timer);
      fail("This browser cannot play that video format.");
    };
    v.onloadeddata = () => {
      clearTimeout(timer);
      const dur = Number.isFinite(v.duration) ? v.duration : 3;
      resolve({
        id: item.id,
        kind: "video",
        name: item.name,
        w: v.videoWidth || REEL_W,
        h: v.videoHeight || REEL_H,
        durationS: Math.min(Math.max(dur, 1.5), 4.5),
        drawable: v,
        video: v,
        dispose: () => {
          v.pause();
          v.removeAttribute("src");
          v.load();
          URL.revokeObjectURL(url);
        },
      });
    };
  });
}

async function loadPhoto(item: MemoryItem, durationS: number): Promise<ReelSource> {
  try {
    const bmp = await createImageBitmap(item.blob);
    return { id: item.id, kind: "photo", name: item.name, w: bmp.width, h: bmp.height, durationS, drawable: bmp, dispose: () => bmp.close() };
  } catch {
    const url = URL.createObjectURL(item.blob);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      throw new Error("This browser cannot open that photo format.");
    }
    return { id: item.id, kind: "photo", name: item.name, w: img.naturalWidth, h: img.naturalHeight, durationS, drawable: img, dispose: () => URL.revokeObjectURL(url) };
  }
}

/** Decode the chosen photos and videos. Anything unreadable is skipped and reported, never silently dropped. */
export async function loadSources(items: MemoryItem[], style: ReelStyle, onProgress?: (done: number, total: number) => void): Promise<LoadedSources> {
  const picked = items.slice(0, MAX_REEL_CLIPS);
  let done = 0;
  const results = await Promise.all(
    picked.map(async (item) => {
      try {
        const s = item.kind === "video" ? await loadVideo(item) : await loadPhoto(item, REEL_STYLES[style].slideS);
        return { s };
      } catch (e) {
        return { err: { name: item.name, reason: e instanceof Error ? e.message : String(e) } };
      } finally {
        onProgress?.(++done, picked.length);
      }
    }),
  );
  return {
    sources: results.flatMap((r) => (r.s ? [r.s] : [])),
    skipped: results.flatMap((r) => (r.err ? [r.err] : [])),
  };
}

// ---------------------------------------------------------------- music (WebAudio synth)
const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);

interface MoodSpec {
  bpm: number;
  /** one chord per bar: root midi note + chord tones as semitone offsets */
  chords: { root: number; tones: number[] }[];
  scale: number[];
}

const MOODS: Record<ReelMusic, MoodSpec> = {
  upbeat: { bpm: 122, chords: [{ root: 48, tones: [0, 4, 7] }, { root: 43, tones: [0, 4, 7] }, { root: 45, tones: [0, 3, 7] }, { root: 41, tones: [0, 4, 7] }], scale: [0, 2, 4, 7, 9] },
  romantic: { bpm: 68, chords: [{ root: 45, tones: [0, 3, 7, 10] }, { root: 41, tones: [0, 4, 7, 11] }, { root: 48, tones: [0, 4, 7, 11] }, { root: 43, tones: [0, 4, 7, 10] }], scale: [0, 3, 5, 7, 10] },
  adventure: { bpm: 108, chords: [{ root: 38, tones: [0, 3, 7] }, { root: 34, tones: [0, 4, 7] }, { root: 36, tones: [0, 4, 7] }, { root: 33, tones: [0, 3, 7] }], scale: [0, 2, 3, 5, 7, 8, 10] },
  chill: { bpm: 78, chords: [{ root: 48, tones: [0, 4, 7, 11] }, { root: 45, tones: [0, 3, 7, 10] }, { root: 50, tones: [0, 3, 7, 10] }, { root: 43, tones: [0, 4, 7, 10] }], scale: [0, 2, 4, 7, 9] },
};

export class MusicEngine {
  private master: GainNode;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private step = 0;
  private noise: AudioBuffer;
  private muted = false;
  private readonly spec: MoodSpec;

  constructor(private ctx: AudioContext, destination: AudioNode, private mood: ReelMusic) {
    this.spec = MOODS[mood];
    const comp = ctx.createDynamicsCompressor();
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(comp);
    comp.connect(destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.03);
  }

  start() {
    if (this.timer) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.nextTime = this.ctx.currentTime + 0.08;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.03);
    this.timer = setInterval(() => {
      const stepS = 60 / this.spec.bpm / 4;
      while (this.nextTime < this.ctx.currentTime + 0.3) {
        this.schedule(this.step, this.nextTime, stepS);
        this.nextTime += stepS;
        this.step++;
      }
    }, 60);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
  }

  private tone(f: number, t: number, dur: number, type: OscillatorType, gain: number, attack = 0.01, lowpass?: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = o;
    if (lowpass) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = lowpass;
      o.connect(lp);
      node = lp;
    }
    node.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private kick(t: number, gain = 0.9) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.25);
  }

  private hit(t: number, dur: number, gain: number, highpass: number) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = highpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  private schedule(step: number, t: number, stepS: number) {
    const bar = Math.floor(step / 16) % this.spec.chords.length;
    const s = step % 16;
    const chord = this.spec.chords[bar];
    const scaleNote = (i: number, oct = 0) => chord.root + 24 + oct * 12 + this.spec.scale[((i % this.spec.scale.length) + this.spec.scale.length) % this.spec.scale.length];
    const arp = [0, 2, 4, 2, 1, 3, 4, 3, 0, 2, 3, 1, 4, 3, 2, 1];

    switch (this.mood) {
      case "upbeat":
        if (s % 4 === 0) this.kick(t);
        if (s % 4 === 2) this.hit(t, 0.05, 0.12, 7000);
        if (s === 4 || s === 12) this.hit(t, 0.14, 0.2, 1800);
        if (s % 2 === 0) this.tone(midi(chord.root), t, stepS * 1.8, "triangle", 0.28, 0.005, 700);
        this.tone(midi(scaleNote(arp[s])), t, stepS * 1.2, "square", 0.06, 0.004, 3200);
        if (s === 0) chord.tones.forEach((o) => this.tone(midi(chord.root + 12 + o), t, stepS * 6, "triangle", 0.07, 0.02));
        break;
      case "romantic":
        if (s === 0) chord.tones.forEach((o) => this.tone(midi(chord.root + 12 + o), t, stepS * 15, "sine", 0.09, 0.6));
        if (s === 0) this.tone(midi(chord.root), t, stepS * 15, "sine", 0.2, 0.3);
        if (s % 2 === 0) this.tone(midi(scaleNote(arp[s], 0)), t, stepS * 3, "triangle", 0.07, 0.02, 2400);
        if (s === 0 || s === 8) this.kick(t, 0.35);
        break;
      case "adventure":
        if (s % 2 === 0) this.tone(midi(chord.root), t, stepS * 1.7, "sawtooth", 0.14, 0.004, 520);
        if (s === 0 || s === 6 || s === 10) this.kick(t, 0.95);
        if (s === 4 || s === 12) this.hit(t, 0.16, 0.24, 1500);
        if (s % 4 === 3) this.hit(t, 0.04, 0.1, 8000);
        this.tone(midi(scaleNote(arp[s], 1)), t, stepS * 0.9, "square", 0.05, 0.003, 2800);
        break;
      case "chill":
        if (s === 0 || s === 10) chord.tones.forEach((o) => this.tone(midi(chord.root + 12 + o), t, stepS * 6, "triangle", 0.085, 0.015, 1500));
        if (s === 0 || s === 8) this.kick(t, 0.55);
        if (s === 4 || s === 12) this.hit(t, 0.13, 0.12, 1400);
        if (s % 2 === 0) this.hit(t, 0.03, 0.05, 8500);
        if (s === 6 || s === 14) this.tone(midi(scaleNote(arp[s])), t, stepS * 2.5, "sine", 0.1, 0.01);
        break;
    }
  }
}

// ---------------------------------------------------------------- player
interface Seg {
  kind: "title" | "clip" | "outro";
  start: number;
  dur: number;
  src?: ReelSource;
  index: number;
}

export interface ReelOptions {
  style: ReelStyle;
  music: ReelMusic;
  title: string;
  subtitle: string;
  dateLine: string;
  watermark: HTMLImageElement | null;
  fontFamily: string;
  /** where the music goes: speakers for preview, a MediaStream destination for export */
  audio?: { ctx: AudioContext; destination: AudioNode };
  /** caption per clip keyed by memory id, e.g. "Day 3 · Nusa Penida island day tour" */
  captions?: Record<string, string>;
}

const easeInOut = (x: number) => x * x * (3 - 2 * x);

export class ReelPlayer {
  readonly total: number;
  t = 0;
  playing = false;
  onTick?: (t: number, total: number) => void;
  onEnd?: () => void;
  private segs: Seg[] = [];
  private raf = 0;
  private last = 0;
  private ctx2d: CanvasRenderingContext2D;
  private music?: MusicEngine;
  private style: StyleSpec;
  private running = new Set<ReelSource>();
  private muted = false;
  private audio?: { ctx: AudioContext; destination: AudioNode };

  constructor(private canvas: HTMLCanvasElement, private sources: ReelSource[], private opts: ReelOptions) {
    canvas.width = REEL_W;
    canvas.height = REEL_H;
    const c = canvas.getContext("2d");
    if (!c) throw new Error("Canvas is not available in this browser.");
    this.ctx2d = c;
    this.audio = opts.audio;
    this.style = REEL_STYLES[opts.style];
    let at = 0;
    const title: Seg = { kind: "title", start: at, dur: 2.4, index: -1 };
    this.segs.push(title);
    at += title.dur;
    sources.forEach((src, i) => {
      const dur = src.kind === "video" ? src.durationS : this.style.slideS;
      this.segs.push({ kind: "clip", start: at, dur, src, index: i });
      at += dur;
    });
    this.segs.push({ kind: "outro", start: at, dur: 2.6, index: sources.length });
    this.total = at + 2.6;
    this.draw(0);
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.music?.setMuted(m);
  }

  /** Called on the first Play tap, because browsers only allow audio after a user gesture. */
  setAudio(audio: { ctx: AudioContext; destination: AudioNode }) {
    this.audio = audio;
  }

  play() {
    if (this.playing) return;
    if (this.t >= this.total) this.t = 0;
    this.playing = true;
    this.last = performance.now();
    if (this.audio && !this.music) {
      this.music = new MusicEngine(this.audio.ctx, this.audio.destination, this.opts.music);
      this.music.setMuted(this.muted);
    }
    this.music?.start();
    const loop = (now: number) => {
      if (!this.playing) return;
      this.t = Math.min(this.total, this.t + (now - this.last) / 1000);
      this.last = now;
      this.draw(this.t);
      this.onTick?.(this.t, this.total);
      if (this.t >= this.total) {
        this.pause();
        this.onEnd?.();
        return;
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  pause() {
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.music?.stop();
    this.running.forEach((s) => s.video?.pause());
    this.running.clear();
  }

  restart() {
    this.pause();
    this.t = 0;
    this.draw(0);
    this.onTick?.(0, this.total);
  }

  destroy() {
    this.pause();
    this.sources.forEach((s) => s.dispose());
  }

  // ---- drawing
  private segAt(t: number): Seg {
    return this.segs.find((s) => t < s.start + s.dur) ?? this.segs[this.segs.length - 1];
  }

  private startVideo(src: ReelSource) {
    if (!src.video || this.running.has(src)) return;
    this.running.add(src);
    src.video.currentTime = 0;
    void src.video.play().catch(() => undefined);
  }

  private stopOthers(keep: ReelSource[]) {
    this.running.forEach((s) => {
      if (!keep.includes(s)) {
        s.video?.pause();
        this.running.delete(s);
      }
    });
  }

  draw(t: number) {
    const c = this.ctx2d;
    const seg = this.segAt(t);
    const local = Math.min(t - seg.start, seg.dur);
    const next = this.segs[this.segs.indexOf(seg) + 1];
    const fadeS = Math.min(this.style.fadeS, seg.dur / 2);
    const inFade = Boolean(next) && local > seg.dur - fadeS;
    const f = inFade ? (local - (seg.dur - fadeS)) / fadeS : 0;

    if (this.playing) {
      const live = [seg.src, inFade ? next?.src : undefined].filter((s): s is ReelSource => Boolean(s));
      live.forEach((s) => this.startVideo(s));
      this.stopOthers(live);
    }

    c.save();
    c.fillStyle = "#0A0A0A";
    c.fillRect(0, 0, REEL_W, REEL_H);

    if (!inFade) {
      this.renderSeg(seg, local, 1, 0);
    } else if (this.style.transition === "push") {
      const e = easeInOut(f);
      this.renderSeg(seg, local, 1, -REEL_W * e);
      this.renderSeg(next, 0, 1, REEL_W * (1 - e));
    } else if (this.style.transition === "dip") {
      if (f < 0.5) this.renderSeg(seg, local, 1 - f * 2, 0);
      else this.renderSeg(next, 0, (f - 0.5) * 2, 0);
    } else {
      this.renderSeg(seg, local, 1, 0);
      this.renderSeg(next, 0, easeInOut(f), 0);
    }

    this.overlays(seg, local);
    c.restore();
  }

  private renderSeg(seg: Seg, local: number, alpha: number, offsetX: number) {
    const c = this.ctx2d;
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.translate(offsetX, 0);
    if (seg.kind === "title") this.drawTitle(local);
    else if (seg.kind === "outro") this.drawOutro(local);
    else if (seg.src) this.drawMedia(seg.src, local / seg.dur, seg.index);
    c.restore();
  }

  private drawMedia(src: ReelSource, p: number, index: number) {
    const c = this.ctx2d;
    if (src.video && src.video.readyState < 2) return;
    const dir = index % 2 === 0 ? 1 : -1;
    const z = 1 + this.style.zoom * (dir > 0 ? p : 1 - p);
    const base = Math.max(REEL_W / src.w, REEL_H / src.h);
    const dw = src.w * base * z;
    const dh = src.h * base * z;
    const panX = (index % 3 - 1) * REEL_W * 0.03 * (p - 0.5) * 2;
    c.filter = this.style.filter;
    c.drawImage(src.drawable, (REEL_W - dw) / 2 + panX, (REEL_H - dh) / 2, dw, dh);
    c.filter = "none";
  }

  private wrap(text: string, maxW: number, font: string): string[] {
    const c = this.ctx2d;
    c.font = font;
    const words = text.split(" ");
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (c.measureText(test).width > maxW && line) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  private drawTitle(local: number) {
    const c = this.ctx2d;
    const first = this.sources[0];
    c.fillStyle = "#0F0F0F";
    c.fillRect(0, 0, REEL_W, REEL_H);
    if (first && !(first.video && first.video.readyState < 2)) {
      c.filter = "blur(14px) brightness(0.55)";
      const base = Math.max(REEL_W / first.w, REEL_H / first.h) * 1.15;
      c.drawImage(first.drawable, (REEL_W - first.w * base) / 2, (REEL_H - first.h * base) / 2, first.w * base, first.h * base);
      c.filter = "none";
    }
    const g = c.createRadialGradient(REEL_W * 0.85, REEL_H * 0.1, 0, REEL_W * 0.85, REEL_H * 0.1, REEL_H * 0.6);
    g.addColorStop(0, "rgba(0,232,228,0.28)");
    g.addColorStop(1, "rgba(0,232,228,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, REEL_W, REEL_H);

    const a = easeInOut(Math.min(1, local / 0.7));
    c.globalAlpha *= a;
    const rise = (1 - a) * 40;
    c.textAlign = "left";
    c.fillStyle = "#D0FF00";
    c.font = `700 26px ${this.opts.fontFamily}`;
    c.fillText("HOLIDAY TRIBE", 64, REEL_H * 0.55 - rise);
    c.fillStyle = "#FFFFFF";
    const lines = this.wrap(this.opts.title, REEL_W - 128, `800 84px ${this.opts.fontFamily}`);
    c.font = `800 84px ${this.opts.fontFamily}`;
    lines.forEach((ln, i) => c.fillText(ln, 64, REEL_H * 0.55 + 92 + i * 96 - rise));
    const below = REEL_H * 0.55 + 92 + lines.length * 96 - rise;
    c.font = `500 34px ${this.opts.fontFamily}`;
    c.fillStyle = "rgba(255,255,255,0.8)";
    c.fillText(this.opts.subtitle, 64, below + 24);
    c.font = `500 28px ${this.opts.fontFamily}`;
    c.fillStyle = "rgba(255,255,255,0.6)";
    c.fillText(this.opts.dateLine, 64, below + 72);
  }

  private drawOutro(local: number) {
    const c = this.ctx2d;
    c.fillStyle = "#0A0A0A";
    c.fillRect(0, 0, REEL_W, REEL_H);
    const g = c.createRadialGradient(REEL_W / 2, REEL_H * 0.45, 0, REEL_W / 2, REEL_H * 0.45, REEL_H * 0.5);
    g.addColorStop(0, "rgba(0,232,228,0.18)");
    g.addColorStop(1, "rgba(0,232,228,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, REEL_W, REEL_H);
    const a = easeInOut(Math.min(1, local / 0.6));
    c.globalAlpha *= a;
    c.textAlign = "center";
    if (this.opts.watermark) {
      const s = 190 * (0.9 + 0.1 * a);
      c.drawImage(this.opts.watermark, (REEL_W - s) / 2, REEL_H * 0.42 - s / 2, s, s);
    }
    c.fillStyle = "#FFFFFF";
    c.font = `700 44px ${this.opts.fontFamily}`;
    c.fillText("Made with Holiday Tribe", REEL_W / 2, REEL_H * 0.42 + 190);
    c.fillStyle = "rgba(255,255,255,0.65)";
    c.font = `500 28px ${this.opts.fontFamily}`;
    c.fillText(this.opts.title, REEL_W / 2, REEL_H * 0.42 + 244);
    c.textAlign = "left";
  }

  private overlays(seg: Seg, local: number) {
    const c = this.ctx2d;
    const isClip = seg.kind === "clip";
    if (isClip) {
      // soft vignette so captions and the watermark stay readable on bright photos
      const v = c.createLinearGradient(0, REEL_H * 0.62, 0, REEL_H);
      v.addColorStop(0, "rgba(0,0,0,0)");
      v.addColorStop(1, "rgba(0,0,0,0.5)");
      c.fillStyle = v;
      c.fillRect(0, REEL_H * 0.62, REEL_W, REEL_H * 0.38);
    }
    const barH = this.style.bars && (isClip || seg.kind === "title") ? REEL_H * 0.09 : 0;
    if (barH) {
      c.fillStyle = "#000";
      c.fillRect(0, 0, REEL_W, barH);
      c.fillRect(0, REEL_H - barH, REEL_W, barH);
    }
    if (isClip) {
      const cap = seg.src ? this.opts.captions?.[seg.src.id] : undefined;
      if (cap) {
        const a = easeInOut(Math.min(1, local / 0.5));
        c.save();
        c.globalAlpha = a;
        c.fillStyle = "#FFFFFF";
        c.font = `700 36px ${this.opts.fontFamily}`;
        c.shadowColor = "rgba(0,0,0,0.6)";
        c.shadowBlur = 12;
        c.textAlign = "left";
        c.fillText(cap, 44, REEL_H - barH - 56);
        c.restore();
      }
    }
    // Holiday Tribe watermark, bottom right, on every frame except the outro (which shows the logo large)
    if (this.opts.watermark && seg.kind !== "outro") {
      const s = 92;
      c.save();
      c.globalAlpha = 0.92;
      c.shadowColor = "rgba(0,0,0,0.5)";
      c.shadowBlur = 14;
      c.drawImage(this.opts.watermark, REEL_W - s - 36, REEL_H - barH - s - 36, s, s);
      c.restore();
    }
  }
}

// ---------------------------------------------------------------- export
export function exportSupported(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;
}

function pickMime(): string | undefined {
  const candidates = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4"];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m));
}

export function loadWatermark(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/brand/icon.webp";
  });
}

export function reelFontFamily(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-jakarta").trim();
  return v ? `${v}, sans-serif` : "system-ui, sans-serif";
}

/**
 * Records the reel in real time (a 20 second reel takes 20 seconds) and resolves with the video file.
 * The browser tab must stay in the foreground, or it throttles drawing and the recording stalls.
 */
export async function exportReelVideo(args: {
  items: MemoryItem[];
  opts: Omit<ReelOptions, "audio" | "watermark" | "fontFamily">;
  onProgress: (fraction: number) => void;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; mime: string; skipped: LoadedSources["skipped"] }> {
  if (!exportSupported()) throw new Error("This browser cannot save video. Try Chrome or Edge, or screen-record the preview.");
  const mime = pickMime();
  if (!mime) throw new Error("This browser has no supported video format for saving.");

  const [{ sources, skipped }, watermark] = await Promise.all([loadSources(args.items, args.opts.style), loadWatermark()]);
  if (sources.length === 0) throw new Error("None of the selected photos or videos could be opened.");
  await document.fonts?.ready;

  const canvas = document.createElement("canvas");
  const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const actx = AudioCtor ? new AudioCtor() : null;
  const dest = actx?.createMediaStreamDestination();
  const player = new ReelPlayer(canvas, sources, { ...args.opts, watermark, fontFamily: reelFontFamily(), audio: actx && dest ? { ctx: actx, destination: dest } : undefined });

  const stream = canvas.captureStream(30);
  dest?.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      player.destroy();
      void actx?.close();
    };
    const abort = () => {
      if (recorder.state !== "inactive") recorder.stop();
      cleanup();
      reject(new DOMException("Export cancelled", "AbortError"));
    };
    args.signal?.addEventListener("abort", abort, { once: true });
    recorder.onerror = () => {
      cleanup();
      reject(new Error("The browser stopped recording the video."));
    };
    recorder.onstop = () => {
      if (args.signal?.aborted) return;
      cleanup();
      resolve({ blob: new Blob(chunks, { type: mime.split(";")[0] }), mime, skipped });
    };
    player.onTick = (t, total) => args.onProgress(t / total);
    player.onEnd = () => setTimeout(() => recorder.state !== "inactive" && recorder.stop(), 250);
    recorder.start(250);
    player.play();
  });
}

"use client";

import { useMemo, useRef, useState } from "react";
import { Camera, Film, ImagePlus, Play, Sparkles, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { BackdropHeader } from "@/components/shared/backdrop";
import { EmptyState } from "@/components/shared/common";
import { MemoryTile, MemoryViewer } from "@/components/memories/memory-tile";
import { ReelStudio, type ReelScope } from "@/components/memories/reel-studio";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDayCards, useMemories, useReels, useTrip, useTripClock } from "@/lib/data/hooks";
import { addMemoryFiles, deleteReel } from "@/lib/memories/media";
import { REEL_MUSIC, REEL_STYLES } from "@/lib/memories/reel";
import { BALI_IMAGES } from "@/lib/mock/tripData";
import { formatDay, formatDateTime } from "@/lib/time/dates";
import { cn, errorMessage } from "@/lib/utils";
import type { MemoryItem, ReelRecord } from "@/lib/types";

type Tab = "all" | number;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function MemoriesPage() {
  const trip = useTrip();
  const cards = useDayCards();
  const clock = useTripClock();
  const memories = useMemories();
  const reels = useReels();

  const [tab, setTab] = useState<Tab | null>(null); // null = pick a sensible default once data is in
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [viewing, setViewing] = useState<MemoryItem | null>(null);
  const [studio, setStudio] = useState<{ scope: ReelScope; existing?: ReelRecord } | null>(null);
  const [busy, setBusy] = useState(false);

  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const byDay = useMemo(() => {
    const m = new Map<number, MemoryItem[]>();
    (memories ?? []).forEach((x) => m.set(x.day_number, [...(m.get(x.day_number) ?? []), x]));
    return m;
  }, [memories]);

  if (!trip || !cards || !clock || !memories || !reels) return <div className="space-y-3 p-4"><Skeleton className="h-40" /><Skeleton className="h-12" /><Skeleton className="h-64" /></div>;

  const activeTab: Tab = tab ?? (clock.phase === "during" && clock.currentDay ? clock.currentDay : "all");
  const tabDay = activeTab === "all" ? null : activeTab;
  const visible = tabDay ? (byDay.get(tabDay) ?? []) : memories;
  const dayCard = tabDay ? cards.find((c) => c.day_number === tabDay) : undefined;
  const scopeItems = selectMode && selected.size > 0 ? visible.filter((m) => selected.has(m.id)) : visible;
  const canReel = scopeItems.length >= 2;

  const switchTab = (t: Tab) => {
    setTab(t);
    setSelectMode(false);
    setSelected(new Set());
  };

  const onFiles = async (files: FileList | null, input: HTMLInputElement | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    if (input) input.value = ""; // allow picking the same file again
    setBusy(true);
    try {
      const { added, failed } = await addMemoryFiles(list, tabDay, clock.now);
      if (added.length > 0) {
        const days = Array.from(new Set(added.map((a) => a.day_number))).sort((a, b) => a - b);
        const videos = added.filter((a) => a.kind === "video").length;
        const photos = added.length - videos;
        const what = [photos && `${photos} photo${photos === 1 ? "" : "s"}`, videos && `${videos} video${videos === 1 ? "" : "s"}`].filter(Boolean).join(" and ");
        toast.success(`Saved ${what} to ${days.length === 1 ? `Day ${days[0]}` : `Days ${days.join(", ")}`}.`);
      }
      failed.forEach((f) => toast.error(`${f.name}: ${f.reason}`));
    } catch (e) {
      toast.error(`Could not save: ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const toggleSelect = (id: string) =>
    setSelected((cur) => {
      const n = new Set(cur);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const openStudio = () => {
    if (!canReel) return;
    setStudio({ scope: { day: tabDay, items: scopeItems } });
    setSelectMode(false);
    setSelected(new Set());
  };

  const playReel = (r: ReelRecord) => {
    const items = (memories ?? []).filter((m) => r.memory_ids.includes(m.id));
    if (items.length === 0) return void toast.error("The photos in this reel were deleted, so it cannot be played.");
    setStudio({ scope: { day: r.day_number, items }, existing: r });
  };

  const tabs: { id: Tab; label: string; count: number }[] = [
    ...cards.map((c) => ({ id: c.day_number as Tab, label: `Day ${c.day_number}`, count: byDay.get(c.day_number)?.length ?? 0 })),
    { id: "all", label: "Full trip", count: memories.length },
  ];

  const grids: { day: number; items: MemoryItem[] }[] =
    tabDay === null
      ? Array.from(byDay.entries()).sort((a, b) => a[0] - b[0]).map(([day, items]) => ({ day, items }))
      : [{ day: tabDay, items: visible }];

  return (
    <div className="pb-8">
      <BackdropHeader image={BALI_IMAGES.day4_tanahlot} title="Memories" subtitle="Capture it. We turn it into a reel." back={false}>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <CaptureButton icon={Camera} label="Take photo" onClick={() => photoRef.current?.click()} disabled={busy} />
          <CaptureButton icon={Video} label="Take video" onClick={() => videoRef.current?.click()} disabled={busy} />
          <CaptureButton icon={ImagePlus} label="Upload" onClick={() => galleryRef.current?.click()} disabled={busy} />
        </div>
        {/* capture opens the camera on phones; on a laptop it falls back to a file picker */}
        <input ref={photoRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Take a photo" onChange={(e) => void onFiles(e.target.files, e.target)} />
        <input ref={videoRef} type="file" accept="video/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Record a video" onChange={(e) => void onFiles(e.target.files, e.target)} />
        <input ref={galleryRef} type="file" accept="image/*,video/*" multiple className="sr-only" tabIndex={-1} aria-label="Upload photos and videos from your gallery" onChange={(e) => void onFiles(e.target.files, e.target)} />
      </BackdropHeader>

      <div className="mt-4 space-y-4 px-4">
        <p className="text-xs leading-5 text-muted-foreground">
          {tabDay ? `New photos and videos go to Day ${tabDay}.` : "Photos and videos are sorted into days by when they were taken."}{" "}
          Saved on this phone, so they work offline.
          {clock.phase === "before" && " Your trip has not started yet, so new ones are filed under Day 1."}
        </p>

        <div role="tablist" aria-label="Memories by day" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {tabs.map((t) => {
            const on = activeTab === t.id;
            return (
              <button
                key={String(t.id)}
                role="tab"
                aria-selected={on}
                onClick={() => switchTab(t.id)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition",
                  on ? "bg-ink text-white dark:bg-lime dark:text-ink" : "border border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
                {t.count > 0 && <span className={cn("rounded-full px-1.5 text-[10px] font-bold", on ? "bg-teal text-ink dark:bg-ink dark:text-teal" : "bg-teal-wash text-teal-ink")}>{t.count}</span>}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate font-heading text-lg font-semibold text-primary">{dayCard ? `Day ${dayCard.day_number}: ${dayCard.title}` : "Full trip"}</h2>
            <p className="text-xs text-muted-foreground">
              {dayCard ? `${formatDay(dayCard.date, { weekday: "long", day: "numeric", month: "long" })} · ` : ""}
              {plural(visible.filter((m) => m.kind === "photo").length, "photo")}, {plural(visible.filter((m) => m.kind === "video").length, "video")}
            </p>
          </div>
          {visible.length > 0 && (
            <Button size="xs" variant={selectMode ? "soft" : "outline"} onClick={() => { setSelectMode((v) => !v); setSelected(new Set()); }}>
              {selectMode ? "Cancel" : "Select"}
            </Button>
          )}
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={Camera}
            title={tabDay ? `No memories for Day ${tabDay} yet` : "No memories yet"}
            body="Tap Take photo to open your camera, or Upload to pick from your gallery. Then turn them into a reel."
            action={<Button variant="accent" size="sm" onClick={() => photoRef.current?.click()}><Camera /> Take photo</Button>}
          />
        ) : (
          <div className="space-y-4">
            {grids.map((g) => (
              <section key={g.day} aria-label={`Day ${g.day} memories`}>
                {tabDay === null && (
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Day {g.day}{cards.find((c) => c.day_number === g.day) ? ` · ${formatDay(cards.find((c) => c.day_number === g.day)!.date, { day: "numeric", month: "short" })}` : ""}
                  </h3>
                )}
                <div className="grid grid-cols-3 gap-1.5">
                  {g.items.map((m) => (
                    <MemoryTile key={m.id} item={m} tz={trip.timezone} selectMode={selectMode} selected={selected.has(m.id)} onOpen={() => setViewing(m)} onToggle={() => toggleSelect(m.id)} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {visible.length > 0 && (
          <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 -mx-4 border-t border-border/70 bg-background/90 px-4 py-3 backdrop-blur">
            <Button size="lg" variant="accent" className="w-full" disabled={!canReel} onClick={openStudio}>
              <Sparkles />
              {selectMode && selected.size > 0
                ? `Create reel from ${selected.size} selected`
                : tabDay
                  ? `Create Day ${tabDay} reel`
                  : "Create full trip reel"}
            </Button>
            {!canReel && <p className="mt-1.5 text-center text-xs text-muted-foreground">Add at least 2 photos or videos to make a reel.</p>}
            {selectMode && selected.size === 0 && <p className="mt-1.5 text-center text-xs text-muted-foreground">Tap photos to choose them, or leave none selected to use all {visible.length}.</p>}
          </div>
        )}

        {reels.length > 0 && (
          <section aria-labelledby="my-reels">
            <h2 id="my-reels" className="mb-2 font-heading text-lg font-semibold text-primary">Your reels</h2>
            <ul className="space-y-2">
              {reels.map((r) => (
                <li key={r.id}>
                  <Card className="flex items-center gap-3 p-3">
                    <button onClick={() => playReel(r)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Play reel ${r.title}`}>
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-ink text-lime"><Play className="ml-0.5 size-5 fill-current" aria-hidden /></span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-primary">{r.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {REEL_STYLES[r.style].label} · {REEL_MUSIC[r.music].label} · {formatDateTime(r.created_at)}
                        </span>
                      </span>
                    </button>
                    <button
                      onClick={() => void deleteReel(r.id).then(() => toast.success("Reel deleted.")).catch((e) => toast.error(`Could not delete: ${errorMessage(e)}`))}
                      className="rounded-full p-2 text-muted-foreground hover:bg-secondary"
                      aria-label={`Delete reel ${r.title}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        )}
        {reels.length === 0 && memories.length > 0 && (
          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground"><Film className="size-3.5" aria-hidden /> Your reels will appear here.</p>
        )}
      </div>

      <MemoryViewer item={viewing} tz={trip.timezone} onClose={() => setViewing(null)} />
      {studio && <ReelStudio open trip={trip} cards={cards} scope={studio.scope} existing={studio.existing} onClose={() => setStudio(null)} />}
    </div>
  );
}

function CaptureButton({ icon: Icon, label, onClick, disabled }: { icon: React.ComponentType<{ className?: string }>; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="glass flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-xs font-semibold transition hover:bg-white active:scale-95 disabled:opacity-60 dark:hover:bg-black/75"
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-ink text-lime dark:bg-lime dark:text-ink"><Icon className="size-5" /></span>
      {label}
    </button>
  );
}

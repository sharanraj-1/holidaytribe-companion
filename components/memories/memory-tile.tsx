"use client";

import { useEffect, useState } from "react";
import { Check, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { deleteMemory } from "@/lib/memories/media";
import { formatClock, formatDay } from "@/lib/time/dates";
import { cn, errorMessage } from "@/lib/utils";
import type { MemoryItem } from "@/lib/types";

/** An object URL for a stored blob, revoked when it is no longer needed. */
export function useBlobUrl(blob: Blob | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

export function MemoryTile({
  item,
  tz,
  selectMode,
  selected,
  onOpen,
  onToggle,
}: {
  item: MemoryItem;
  tz: string;
  selectMode: boolean;
  selected: boolean;
  onOpen: () => void;
  onToggle: () => void;
}) {
  const url = useBlobUrl(item.blob);
  const time = formatClock(item.taken_at, tz);
  return (
    <button
      type="button"
      onClick={selectMode ? onToggle : onOpen}
      aria-label={selectMode ? `${selected ? "Deselect" : "Select"} ${item.kind} from ${time}` : `Open ${item.kind} from ${time}`}
      aria-pressed={selectMode ? selected : undefined}
      className={cn(
        "group relative aspect-square overflow-hidden rounded-xl bg-muted transition duration-200 active:scale-[0.97]",
        // Selection is teal (state); the lime "Create reel" button that acts on the selection is the action
        selected && "ring-2 ring-teal-ink ring-offset-2 ring-offset-background",
      )}
    >
      {url &&
        (item.kind === "photo" ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob: URLs cannot go through next/image
          <img src={url} alt="" className="size-full animate-img-in object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <video src={`${url}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />
        ))}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 pb-1 pt-4 text-left text-[10px] font-semibold text-white">{time}</span>
      {item.kind === "video" && (
        <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur" aria-hidden>
          <Play className="ml-px size-3 fill-current" />
        </span>
      )}
      {selectMode && (
        <span className={cn("absolute left-1.5 top-1.5 flex size-6 items-center justify-center rounded-full border-2 border-white text-ink transition", selected ? "bg-teal" : "bg-black/30")} aria-hidden>
          {selected && <Check className="size-3.5" strokeWidth={3} />}
        </span>
      )}
    </button>
  );
}

/** Full-size view of one memory, with delete (two taps, so it cannot happen by accident). */
export function MemoryViewer({ item, tz, onClose }: { item: MemoryItem | null; tz: string; onClose: () => void }) {
  const url = useBlobUrl(item?.blob);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => setConfirm(false), [item?.id]);

  const remove = async () => {
    if (!item) return;
    if (!confirm) return setConfirm(true);
    setBusy(true);
    try {
      await deleteMemory(item.id);
      toast.success(`${item.kind === "photo" ? "Photo" : "Video"} deleted from this phone.`);
      onClose();
    } catch (e) {
      toast.error(`Could not delete: ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={Boolean(item)} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="max-h-[94dvh]">
        {item && (
          <>
            <SheetTitle className="pr-10">{item.kind === "photo" ? "Photo" : "Video"} · Day {item.day_number}</SheetTitle>
            <SheetDescription>
              {formatDay(item.taken_at.slice(0, 10), { weekday: "short", day: "numeric", month: "short" })}, {formatClock(item.taken_at, tz)}
            </SheetDescription>
            <div className="mt-3 overflow-hidden rounded-2xl bg-black">
              {url &&
                (item.kind === "photo" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- blob: URLs cannot go through next/image
                  <img src={url} alt={`Your photo from Day ${item.day_number}`} className="mx-auto max-h-[58dvh] w-full object-contain" />
                ) : (
                  <video src={url} controls playsInline className="mx-auto max-h-[58dvh] w-full" />
                ))}
            </div>
            <Button variant={confirm ? "destructive" : "outline"} className="mt-3 w-full" onClick={() => void remove()} loading={busy}>
              <Trash2 /> {confirm ? "Tap again to delete for good" : "Delete"}
            </Button>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

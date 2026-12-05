"use client";

import { ArrowDown, ExternalLink, Play } from "lucide-react";
import { toast } from "sonner";
import { ImageBackdrop } from "@/components/shared/backdrop";
import { Button } from "@/components/ui/button";
import { exploreVideosForDay, youtubeSearchUrl } from "@/lib/mock/explore";
import { useIsOnline } from "@/lib/state/stores";

/**
 * "See it first": video cards for the day's place. Each opens a YouTube search in a new tab (we do
 * not hold vetted video IDs). Needs a connection, so offline it says so instead of failing silently.
 */
export function ExploreVideos({ day }: { day: number }) {
  const online = useIsOnline();
  const videos = exploreVideosForDay(day);
  return (
    <section aria-labelledby="explore-title">
      <div className="mb-2">
        <h2 id="explore-title" className="font-heading text-lg font-semibold text-primary">See it first</h2>
        <p className="text-xs text-muted-foreground">Short videos about today&apos;s places. They open on YouTube.</p>
      </div>
      <ul className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
        {videos.map((v) => (
          <li key={v.id} className="w-[148px] shrink-0 snap-start">
            <a
              href={youtubeSearchUrl(v.query)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!online) {
                  e.preventDefault();
                  toast.warning("You are offline. Videos open on YouTube when you are back online.");
                }
              }}
              aria-label={`${v.category}: ${v.title}. Opens YouTube in a new tab.`}
              className="group relative block aspect-[3/4] overflow-hidden rounded-2xl text-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift active:scale-[0.98]"
            >
              <ImageBackdrop src={v.image} sizes="148px" overlayClassName="bg-gradient-to-b from-black/30 via-black/10 to-black/80" className="[&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105" />
              <span className="glass-chip absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold">{v.category}</span>
              <span className="absolute left-1/2 top-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-lift transition group-hover:scale-110" aria-hidden>
                <Play className="ml-0.5 size-5 fill-current" />
              </span>
              <span className="absolute inset-x-0 bottom-0 p-2.5">
                <span className="line-clamp-3 block text-xs font-semibold leading-snug drop-shadow">{v.title}</span>
                <span className="mt-1 flex items-center gap-1 text-[10px] text-white/80"><ExternalLink className="size-3" aria-hidden />Watch on {v.source}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex items-center justify-between gap-3 rounded-2xl border border-gold/60 bg-gold-50 p-3.5">
        <p className="font-heading text-sm font-semibold text-primary">Want to add this to your trip?</p>
        <Button asChild size="xs" variant="gold">
          <a href="#nearby">See activities <ArrowDown /></a>
        </Button>
      </div>
    </section>
  );
}

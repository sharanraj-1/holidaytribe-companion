import { BALI_IMAGES } from "@/lib/mock/tripData";

/**
 * "See it first" video cards for each day. We do not have a vetted list of video IDs, and inventing
 * IDs would give travellers dead links. So every card opens a YouTube search for that place and
 * topic instead. The thumbnails are destination photos, not video frames, and no durations are
 * shown because we do not know them.
 */
export type ExploreCategory = "What to expect" | "Hidden gems" | "Food guide" | "Cultural tips";

export interface ExploreVideo {
  id: string;
  category: ExploreCategory;
  title: string;
  /** What the YouTube search is for */
  query: string;
  image: string;
  source: "YouTube";
}

interface Place {
  place: string;
  image: string;
  /** one title per category, tailored to the place */
  titles: Record<ExploreCategory, string>;
}

const PLACES: Record<number, Place> = {
  1: {
    place: "Ubud",
    image: BALI_IMAGES.day1_ubud,
    titles: {
      "What to expect": "First day in Ubud: what to expect",
      "Hidden gems": "Hidden corners of Ubud",
      "Food guide": "Where to eat in Ubud",
      "Cultural tips": "Temple and sarong etiquette in Ubud",
    },
  },
  2: {
    place: "Tegalalang and Tirta Empul",
    image: BALI_IMAGES.day2_temple,
    titles: {
      "What to expect": "Tegalalang rice terraces: what to expect",
      "Hidden gems": "Quiet spots near Tirta Empul",
      "Food guide": "Lunch near Tegalalang",
      "Cultural tips": "Purification ritual at Tirta Empul: how it works",
    },
  },
  3: {
    place: "Nusa Penida",
    image: BALI_IMAGES.day3_beach,
    titles: {
      "What to expect": "Nusa Penida day trip: what to expect",
      "Hidden gems": "Hidden beaches on Nusa Penida",
      "Food guide": "Food stops on Nusa Penida",
      "Cultural tips": "Boat and cliff safety on Nusa Penida",
    },
  },
  4: {
    place: "Tanah Lot and Seminyak",
    image: BALI_IMAGES.day4_tanahlot,
    titles: {
      "What to expect": "Tanah Lot at sunset: what to expect",
      "Hidden gems": "Hidden spots in Seminyak",
      "Food guide": "First dinner in Seminyak",
      "Cultural tips": "Visiting sea temples respectfully",
    },
  },
  5: {
    place: "Tanjung Benoa",
    image: BALI_IMAGES.day5_diving,
    titles: {
      "What to expect": "Tanjung Benoa water sports: what to expect",
      "Hidden gems": "Quieter beaches near Nusa Dua",
      "Food guide": "Seafood near Tanjung Benoa",
      "Cultural tips": "Beach and water safety tips",
    },
  },
  6: {
    place: "Uluwatu and Jimbaran",
    image: BALI_IMAGES.day6_sunset,
    titles: {
      "What to expect": "Uluwatu Temple and Kecak dance: what to expect",
      "Hidden gems": "Hidden beaches near Uluwatu",
      "Food guide": "Jimbaran seafood dinner guide",
      "Cultural tips": "Uluwatu monkeys and temple rules",
    },
  },
  7: {
    place: "Seminyak",
    image: BALI_IMAGES.day7_beachclub,
    titles: {
      "What to expect": "A free day in Seminyak: ideas",
      "Hidden gems": "Hidden cafes in Seminyak",
      "Food guide": "Best Seminyak breakfast and brunch",
      "Cultural tips": "Shopping and bargaining tips in Bali",
    },
  },
  8: {
    place: "Bali airport and departure",
    image: BALI_IMAGES.day8_farewell,
    titles: {
      "What to expect": "Ngurah Rai airport: departure tips",
      "Hidden gems": "Last-minute gifts to take home",
      "Food guide": "Where to eat near the airport",
      "Cultural tips": "Customs rules when leaving Bali",
    },
  },
};

const CATEGORIES: ExploreCategory[] = ["What to expect", "Hidden gems", "Food guide", "Cultural tips"];

/** A YouTube search link. Opens real results, never a dead video. */
export function youtubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

export function exploreVideosForDay(day: number): ExploreVideo[] {
  const p = PLACES[day] ?? PLACES[1];
  // the first card uses the day photo, the rest use other Bali photos so the row never repeats one image
  const pool = Array.from(new Set([p.image, BALI_IMAGES.hero, BALI_IMAGES.day2_temple, BALI_IMAGES.day6_sunset, BALI_IMAGES.day1_ubud, BALI_IMAGES.day3_beach]));
  return CATEGORIES.map((category, i) => ({
    id: `d${day}-${i}`,
    category,
    title: p.titles[category],
    query: `${p.place} Bali ${category === "What to expect" ? "travel guide" : category.toLowerCase()} shorts`,
    image: pool[i] ?? p.image,
    source: "YouTube",
  }));
}

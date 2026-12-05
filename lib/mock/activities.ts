/**
 * Mock "things to do nearby" add-ons for the Bali trip. Static data only: prices, ratings and
 * distances are illustrative, and nothing here is bookable. Add-ons that are already part of the
 * booking (Tegalalang and Tirta Empul on Day 2, Uluwatu and Kecak on Day 6) are deliberately left
 * out so we never try to sell a traveller something they already paid for.
 */
export interface Activity {
  id: string;
  name: string;
  /** area heading on the /activities page */
  area: string;
  /** the trip day this suggestion belongs to (the day it fits best) */
  day: number;
  /** INR per person */
  priceInr: number;
  durationH: number;
  /** from the hotel you wake up in that day */
  distanceKm: number;
  rating: number;
  reviews: number;
  image: string;
  blurb: string;
}

import type { AddOn } from "@/lib/mock/addons";

const photo = (id: string) => `https://images.unsplash.com/${id}?w=640&q=75`;

// Photos already checked by eye (Bali scenery). Reused across cards where there is no closer match.
const IMG = {
  jungle: photo("photo-1552733407-5d5c46c3bb3b"),
  palms: photo("photo-1520454974749-611b7248ffdb"),
  aerialTerraces: photo("photo-1559628233-100c798642d4"),
  terraces: photo("photo-1555400038-63f5ba517a47"),
  villaPool: photo("photo-1582610116397-edb318620f90"),
  flowersTemple: photo("photo-1544644181-1484b3fdfc62"),
  temple: photo("photo-1604999333679-b86d54738315"),
  divers: photo("photo-1544551763-46a013bb70d5"),
  gate: photo("photo-1537953773345-d172ccf13cf1"),
  sunrise: photo("photo-1507525428034-b723cf961d3e"),
  tanahLot: photo("photo-1518548419970-58e3b4079ab2"),
  cove: photo("photo-1604999565976-8913ad2ddb7c"),
  diamond: photo("photo-1573790387438-4da905039392"),
  beachClub: photo("photo-1540541338287-41700207dee6"),
  resortPool: photo("photo-1571896349842-33c89424de2d"),
};

export const ACTIVITIES: Activity[] = [
  // Day 1: arrive in Ubud
  { id: "monkey-forest", name: "Monkey Forest Walk", area: "Ubud", day: 1, priceInr: 500, durationH: 2, distanceKm: 3.2, rating: 4.6, reviews: 1284, image: IMG.palms, blurb: "A guided stroll through the sanctuary's forest paths and temples." },
  { id: "campuhan-ridge", name: "Campuhan Ridge Walk and Photo Tour", area: "Ubud", day: 1, priceInr: 800, durationH: 3, distanceKm: 2.1, rating: 4.7, reviews: 642, image: IMG.aerialTerraces, blurb: "Golden-hour ridge walk with a local photographer for your family portraits." },
  { id: "cooking-class", name: "Balinese Cooking Class", area: "Ubud", day: 1, priceInr: 1500, durationH: 4, distanceKm: 1.4, rating: 4.8, reviews: 903, image: IMG.villaPool, blurb: "Market visit and a hands-on class. Vegetarian menu available." },

  // Day 2: Tegalalang and Tirta Empul are already in the plan, so these are different
  { id: "atv-rice-fields", name: "ATV Ride Through Rice Fields", area: "Ubud", day: 2, priceInr: 2000, durationH: 2, distanceKm: 6.5, rating: 4.5, reviews: 771, image: IMG.terraces, blurb: "Muddy, fun and family-friendly (riders 12+, tandem for kids). Helmets provided." },
  { id: "art-market-palace", name: "Ubud Art Market and Palace Walk", area: "Ubud", day: 2, priceInr: 400, durationH: 2, distanceKm: 2.8, rating: 4.4, reviews: 512, image: IMG.flowersTemple, blurb: "Guided walk with bargaining tips, so you know what fair prices look like." },
  { id: "tegenungan", name: "Tegenungan Waterfall Visit", area: "Ubud", day: 2, priceInr: 500, durationH: 2, distanceKm: 9.0, rating: 4.5, reviews: 688, image: IMG.jungle, blurb: "Short stair walk down to a swimmable waterfall. Entry included." },

  // Day 3: Nusa Penida day
  { id: "blue-lagoon-snorkel", name: "Snorkelling at Blue Lagoon", area: "Nusa Penida and islands", day: 3, priceInr: 1200, durationH: 3, distanceKm: 4.0, rating: 4.7, reviews: 1056, image: IMG.divers, blurb: "Gear and a guide included. Calm waters, suitable for first-timers." },
  { id: "bali-swing", name: "Bali Swing Experience", area: "Ubud", day: 3, priceInr: 1000, durationH: 1, distanceKm: 5.3, rating: 4.4, reviews: 1490, image: IMG.gate, blurb: "Jungle swings and photo nests over the valley. Evening slots are quieter." },
  { id: "legong-dance", name: "Legong Dance Evening", area: "Ubud", day: 3, priceInr: 700, durationH: 2, distanceKm: 1.9, rating: 4.6, reviews: 833, image: IMG.temple, blurb: "Classical Balinese dance in a temple courtyard after your island day." },

  // Day 4: Ubud to Seminyak
  { id: "batur-sunrise", name: "Mount Batur Sunrise Trek", area: "Ubud", day: 4, priceInr: 2500, durationH: 6, distanceKm: 32, rating: 4.8, reviews: 1721, image: IMG.sunrise, blurb: "3 am pickup, summit sunrise and breakfast. Back before your 11:30 transfer." },
  { id: "ayung-rafting", name: "White Water Rafting", area: "Ubud", day: 4, priceInr: 1800, durationH: 3, distanceKm: 7.4, rating: 4.6, reviews: 947, image: IMG.jungle, blurb: "Grade II-III rapids through the Ayung river gorge, with lunch." },
  { id: "seminyak-sunset-yoga", name: "Seminyak Sunset Beach Yoga", area: "Seminyak", day: 4, priceInr: 900, durationH: 1.5, distanceKm: 0.8, rating: 4.5, reviews: 264, image: IMG.tanahLot, blurb: "Gentle class on the sand, ten minutes' walk from your resort." },

  // Day 5: Tanjung Benoa water sports
  { id: "spa-massage", name: "Spa and Massage", area: "Seminyak", day: 5, priceInr: 1500, durationH: 2, distanceKm: 0.6, rating: 4.7, reviews: 1380, image: IMG.villaPool, blurb: "Traditional Balinese massage and a flower foot soak." },
  { id: "turtle-conservation", name: "Turtle Conservation Visit", area: "Tanjung Benoa and Nusa Dua", day: 5, priceInr: 900, durationH: 2, distanceKm: 12, rating: 4.3, reviews: 402, image: IMG.cove, blurb: "See rescued turtles up close and learn how the centre works." },
  { id: "sunset-beach-club", name: "Sunset Beach Club Pass", area: "Seminyak", day: 5, priceInr: 700, durationH: 3, distanceKm: 1.2, rating: 4.5, reviews: 590, image: IMG.beachClub, blurb: "Daybed, pool and a welcome drink as the sun goes down." },

  // Day 6: Uluwatu and Kecak are already booked
  { id: "padang-padang", name: "Padang Padang and Suluban Beach Hop", area: "Uluwatu and Jimbaran", day: 6, priceInr: 1100, durationH: 3, distanceKm: 24, rating: 4.6, reviews: 478, image: IMG.cove, blurb: "Two cliff-side beaches with a private car, before your afternoon temple visit." },
  { id: "kuta-surf", name: "Sunrise Surf Lesson", area: "Seminyak", day: 6, priceInr: 1800, durationH: 2, distanceKm: 6.0, rating: 4.6, reviews: 356, image: IMG.diamond, blurb: "Beginner-friendly waves, board and instructor included." },
  { id: "jimbaran-photoshoot", name: "Jimbaran Sunset Photoshoot", area: "Uluwatu and Jimbaran", day: 6, priceInr: 2200, durationH: 2, distanceKm: 19, rating: 4.8, reviews: 219, image: IMG.sunrise, blurb: "A photographer joins you on the beach before your seafood dinner." },

  // Day 7: free day in Seminyak
  { id: "beach-club-day", name: "Beach Club Day Pass", area: "Seminyak", day: 7, priceInr: 1200, durationH: 4, distanceKm: 1.5, rating: 4.5, reviews: 641, image: IMG.resortPool, blurb: "Pool, loungers and a food credit. Kids welcome until 6 pm." },
  { id: "seminyak-shopping", name: "Seminyak Boutique and Cafe Walk", area: "Seminyak", day: 7, priceInr: 500, durationH: 3, distanceKm: 0.4, rating: 4.3, reviews: 188, image: IMG.palms, blurb: "A local guide takes you through Jl. Kayu Aya's best small shops and cafes." },
  { id: "flower-bath-spa", name: "Couples Flower Bath Ritual", area: "Seminyak", day: 7, priceInr: 2200, durationH: 2, distanceKm: 0.9, rating: 4.8, reviews: 305, image: IMG.flowersTemple, blurb: "Scrub, massage and a flower bath. Good for a quiet last evening." },

  // Day 8: departure
  { id: "express-spa", name: "Express Spa Before Your Flight", area: "Seminyak", day: 8, priceInr: 900, durationH: 1, distanceKm: 0.6, rating: 4.5, reviews: 270, image: IMG.villaPool, blurb: "A one-hour neck and shoulder massage that fits before check-out." },
  { id: "souvenir-walk", name: "Souvenir Shopping Walk", area: "Seminyak", day: 8, priceInr: 400, durationH: 2, distanceKm: 0.5, rating: 4.2, reviews: 140, image: IMG.palms, blurb: "Pick up gifts with a guide who knows fair prices." },
  { id: "brunch-tour", name: "Balinese Coffee and Brunch Tour", area: "Seminyak", day: 8, priceInr: 700, durationH: 2, distanceKm: 0.7, rating: 4.4, reviews: 163, image: IMG.beachClub, blurb: "Three cafes, local coffee and snacks. Back well before your 13:30 pickup." },
];

export const AREA_ORDER = ["Ubud", "Nusa Penida and islands", "Seminyak", "Tanjung Benoa and Nusa Dua", "Uluwatu and Jimbaran"];

export function activitiesForDay(day: number): Activity[] {
  return ACTIVITIES.filter((a) => a.day === day);
}

export function activitiesByArea(): { area: string; items: Activity[] }[] {
  const areas = Array.from(new Set(ACTIVITIES.map((a) => a.area))).sort((a, b) => (AREA_ORDER.indexOf(a) + 1 || 99) - (AREA_ORDER.indexOf(b) + 1 || 99));
  return areas.map((area) => ({ area, items: ACTIVITIES.filter((a) => a.area === area) }));
}

export const activityToAddOn = (a: Activity): AddOn => ({
  id: a.id,
  name: a.name,
  priceInr: a.priceInr,
  unit: "person",
  durationLabel: durationLabel(a.durationH),
  day: a.day,
});

export function durationLabel(h: number): string {
  if (h < 1) return `${Math.round(h * 60)} min`;
  return `${h}h`;
}

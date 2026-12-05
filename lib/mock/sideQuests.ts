/**
 * Mock "side quests": suggestions matched to who is travelling. Venue names, prices and durations
 * are illustrative prototype data only. Nothing here is bookable and no venue is a partner.
 */
import type { AddOn } from "@/lib/mock/addons";
import type { TripType } from "@/lib/types";

export type QuestArea = "ubud" | "seminyak" | "uluwatu" | "anywhere";
export type QuestIcon =
  | "flame" | "sparkles" | "sunset" | "camera" | "flower" | "bike" | "soup" | "brain" | "palette" | "leaf" | "waves"
  | "droplets" | "pawprint" | "pizza" | "icecream" | "trees" | "martini" | "mic" | "volleyball" | "ship" | "crown" | "party";

export interface SideQuest extends AddOn {
  type: TripType;
  area: QuestArea;
  icon: QuestIcon;
  image: string;
  blurb: string;
}

const photo = (id: string) => `https://images.unsplash.com/${id}?w=640&q=75`;

// Photos already checked by eye (Bali scenery). Reused where there is no closer match.
const IMG = {
  hero: photo("photo-1537996194471-e657df975ab4"),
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

export const TYPE_INFO: Record<TripType, { label: string; plural: string; headline: string }> = {
  couple: { label: "Couple", plural: "Couples", headline: "Romance picks for two" },
  solo: { label: "Solo", plural: "Solo", headline: "Off the beaten path" },
  family: { label: "Family", plural: "Family", headline: "Fun for the whole family" },
  friends: { label: "Friends", plural: "Friends", headline: "Squad goals" },
};

export const TYPE_ORDER: TripType[] = ["family", "couple", "solo", "friends"];

export const SIDE_QUESTS: SideQuest[] = [
  // ---- couples
  { id: "quest-candlelight", type: "couple", area: "ubud", icon: "flame", name: "Candlelight dinner at Swept Away, Ubud", priceInr: 4500, unit: "couple", durationLabel: "2h", image: IMG.villaPool, blurb: "A riverside table lit by candles, set for two." },
  { id: "quest-couples-spa", type: "couple", area: "ubud", icon: "sparkles", name: "Couple's spa at Fivelements", priceInr: 6000, unit: "couple", durationLabel: "2h", image: IMG.flowersTemple, blurb: "Side-by-side treatments in a jungle sanctuary." },
  { id: "quest-sunset-cruise", type: "couple", area: "seminyak", icon: "sunset", name: "Private sunset cruise", priceInr: 8000, unit: "couple", durationLabel: "2.5h", image: IMG.sunrise, blurb: "A private boat at golden hour, champagne included." },
  { id: "quest-couple-photo", type: "couple", area: "ubud", icon: "camera", name: "Couple photoshoot at the rice terraces", priceInr: 3000, unit: "couple", durationLabel: "1h", image: IMG.terraces, blurb: "A professional photographer and edited photos within a day." },
  { id: "quest-flower-bath", type: "couple", area: "anywhere", icon: "flower", name: "Flower bath ritual", priceInr: 2500, unit: "couple", durationLabel: "1.5h", image: IMG.tanahLot, blurb: "A petal-filled bath for two, at your resort or a spa." },

  // ---- solo
  { id: "quest-scooter", type: "solo", area: "ubud", icon: "bike", name: "Scooter and hidden waterfalls", priceInr: 400, unit: "day", durationLabel: "full day", image: IMG.jungle, blurb: "Rent a scooter and follow a map of quiet waterfalls. A licence is needed." },
  { id: "quest-street-food", type: "solo", area: "ubud", icon: "soup", name: "Street food tour with a local guide", priceInr: 800, unit: "person", durationLabel: "3h", image: IMG.palms, blurb: "Warungs and night markets, with a guide who orders for you." },
  { id: "quest-meditation", type: "solo", area: "ubud", icon: "brain", name: "Silent meditation retreat, half day", priceInr: 1200, unit: "person", durationLabel: "half day", image: IMG.temple, blurb: "A quiet morning of guided stillness." },
  { id: "quest-silver", type: "solo", area: "ubud", icon: "palette", name: "Silver jewellery making class", priceInr: 1500, unit: "person", durationLabel: "2h", image: IMG.flowersTemple, blurb: "Design and make a ring or pendant to take home." },
  { id: "quest-jungle-pool", type: "solo", area: "ubud", icon: "leaf", name: "Secret jungle pool the locals know", priceInr: 200, unit: "entry", durationLabel: "1-2h", image: IMG.aerialTerraces, blurb: "A short walk to a pool few visitors find." },
  { id: "quest-canggu-surf", type: "solo", area: "seminyak", icon: "waves", name: "Surf lesson at Canggu", priceInr: 1000, unit: "person", durationLabel: "2h", image: IMG.diamond, blurb: "Beginner lessons with board and instructor." },

  // ---- family (the demo trip)
  { id: "quest-waterbom", type: "family", area: "seminyak", icon: "droplets", name: "Waterbom Bali waterpark", priceInr: 2800, unit: "person", durationLabel: "full day", image: IMG.resortPool, blurb: "Slides for every age. Kids love it." },
  { id: "quest-monkey-kids", type: "family", area: "ubud", icon: "pawprint", name: "Monkey Forest with a kids' guide", priceInr: 600, unit: "person", durationLabel: "2h", image: IMG.palms, blurb: "A guide who turns the walk into a treasure hunt." },
  { id: "quest-pizza-class", type: "family", area: "ubud", icon: "pizza", name: "Pizza-making class for kids at Bali Buda", priceInr: 1200, unit: "family", durationLabel: "1.5h", image: IMG.villaPool, blurb: "Roll, top and bake. Vegetarian toppings." },
  { id: "quest-zoo", type: "family", area: "ubud", icon: "pawprint", name: "Bali Zoo family pass", priceInr: 3500, unit: "family", durationLabel: "3h", image: IMG.jungle, blurb: "A family of 4 pass with animal encounters." },
  { id: "quest-cycling", type: "family", area: "ubud", icon: "bike", name: "Family cycling through rice paddies", priceInr: 1500, unit: "person", durationLabel: "3h", image: IMG.terraces, blurb: "Mostly downhill, with a village stop and breakfast." },
  { id: "quest-batik", type: "family", area: "ubud", icon: "palette", name: "Family batik painting class", priceInr: 800, unit: "person", durationLabel: "2h", image: IMG.flowersTemple, blurb: "Paint your own batik cloth to frame at home." },
  { id: "quest-gelato", type: "family", area: "seminyak", icon: "icecream", name: "Gelato tour of Seminyak", priceInr: 400, unit: "person", durationLabel: "1.5h", image: IMG.beachClub, blurb: "Three scoops, three shops, one very happy family." },

  // ---- friends
  { id: "quest-beach-club", type: "friends", area: "seminyak", icon: "party", name: "Beach club day pass at Potato Head", priceInr: 2000, unit: "person", durationLabel: "4h", image: IMG.beachClub, blurb: "Daybeds, pool and a sunset set." },
  { id: "quest-pub-crawl", type: "friends", area: "seminyak", icon: "martini", name: "Pub crawl in Seminyak", priceInr: 1500, unit: "person", durationLabel: "4 bars", image: IMG.sunrise, blurb: "Four bars, a guide and one safe ride home." },
  { id: "quest-group-surf", type: "friends", area: "seminyak", icon: "waves", name: "Group surf lesson", priceInr: 900, unit: "person", durationLabel: "2h", image: IMG.diamond, blurb: "Lessons for the whole group, with photos." },
  { id: "quest-karaoke", type: "friends", area: "seminyak", icon: "mic", name: "Karaoke night at Sky Garden", priceInr: 500, unit: "entry", durationLabel: "evening", image: IMG.tanahLot, blurb: "Entry only, drinks are extra.", note: "plus drinks" },
  { id: "quest-volleyball", type: "friends", area: "seminyak", icon: "volleyball", name: "Beach volleyball and BBQ setup", priceInr: 3000, unit: "group", durationLabel: "3h", image: IMG.cove, blurb: "Net, ball, grill and a beach spot, sorted." },
  { id: "quest-boat-party", type: "friends", area: "seminyak", icon: "ship", name: "Group boat party to Nusa Penida", priceInr: 4000, unit: "person", durationLabel: "full day", image: IMG.divers, blurb: "Music, snorkelling and a cliff-side lunch." },
  { id: "quest-omnia", type: "friends", area: "uluwatu", icon: "crown", name: "VIP table at OMNIA Dayclub", priceInr: 5000, unit: "person", durationLabel: "5h", image: IMG.resortPool, blurb: "A reserved cliff-top table with a view." },
];

/** Where the traveller is waking up on each trip day. */
const DAY_AREAS: Record<number, QuestArea[]> = {
  1: ["ubud"],
  2: ["ubud"],
  3: ["ubud"],
  4: ["seminyak"],
  5: ["seminyak"],
  6: ["seminyak", "uluwatu"],
  7: ["seminyak"],
  8: ["seminyak"],
};

export function questsForType(type: TripType): SideQuest[] {
  return SIDE_QUESTS.filter((q) => q.type === type);
}

/** The 2-3 quests of this trip type that fit where the traveller is on a given day. */
export function questsForDay(type: TripType, day: number, max = 3): SideQuest[] {
  const areas = DAY_AREAS[day] ?? ["ubud"];
  return questsForType(type)
    .filter((q) => q.area === "anywhere" || areas.includes(q.area))
    .slice(0, max);
}

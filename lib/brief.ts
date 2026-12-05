import type { DayCard, EveningBrief } from "@/lib/types";
import { formatHm } from "@/lib/time/dates";

/**
 * Evening brief generator. PRD v1 defers AI generation, so this is a deterministic
 * template over the day card (the same data the real Edge Function would read).
 */
export function carryItemsFor(card: DayCard): string[] {
  const text = card.items.map((i) => `${i.title} ${i.description ?? ""}`).join(" ").toLowerCase();
  const items = new Set<string>(["Passports (originals)", "Phone with this app, charged", "Water bottle"]);
  if (/temple|tirta|uluwatu|pura/.test(text)) items.add("Sarong and covered shoulders for temples");
  if (/boat|beach|water sports|snorkel|swim/.test(text)) items.add("Swimwear, towel and reef-safe sunscreen");
  if (/boat/.test(text)) items.add("Motion-sickness tablets (fast boat)");
  if (/rice|trek|walk|cliff|nusa/.test(text)) items.add("Comfortable walking shoes");
  if (card.weather.rain_chance_pct >= 40) items.add("Light rain jacket");
  if (/airport|flight|departure/.test(text)) items.add("Boarding passes and e-visa copy");
  items.add("Cash in small notes (tips only, everything else is already paid)");
  return Array.from(items);
}

export function buildBriefData(card: DayCard): EveningBrief["data"] {
  const pickups = card.items
    .filter((i) => i.type === "transfer" || i.type === "activity")
    .filter((i) => i.driver_name || i.type === "transfer")
    .map((i) => ({ time: i.time, title: i.title, driver_name: i.driver_name, driver_phone: i.driver_phone }));
  const meals = card.items
    .filter((i) => i.type === "meal")
    .map((i) => ({ label: i.title, included: i.included, veg: i.meal?.veg ?? true }));
  const already_paid = card.items
    .filter((i) => i.already_paid_risk)
    .map((i) => `${i.title} is already paid. Do not pay extra on the spot.`);
  return {
    weather: card.weather_summary,
    pickups,
    meals,
    carry_items: carryItemsFor(card),
    already_paid,
  };
}

export function buildBriefContent(card: DayCard, captainName: string): { content: string; content_sms: string } {
  const data = buildBriefData(card);
  const first = data.pickups[0];
  const pickupLine = first
    ? `First pickup is at ${formatHm(first.time)}${first.driver_name ? ` with ${first.driver_name}` : ""}.`
    : "There is no fixed pickup, so your day is yours.";
  const includedMeals = data.meals.filter((m) => m.included);
  const mealLine = includedMeals.length
    ? `Included: ${includedMeals.map((m) => `${m.label}${m.veg ? " (veg)" : ""}`).join(", ")}.`
    : "No meals are included tomorrow, so plan your own.";
  const content = `Tomorrow is Day ${card.day_number}: ${card.title}. ${pickupLine} ${mealLine} Weather: ${card.weather_summary}. ${captainName} is on call if anything changes.`;
  const sms = `HT Day ${card.day_number}: ${first ? `pickup ${formatHm(first.time)}` : "no pickup"}. ${card.weather.condition} ${card.weather.high_c}C. Captain ${captainName.split(" ")[0]} on call.`;
  return { content, content_sms: sms.slice(0, 160) };
}

export function buildBrief(
  tripId: string,
  card: DayCard,
  captainName: string,
  id: string,
  nowIso: string,
): EveningBrief {
  const { content, content_sms } = buildBriefContent(card, captainName);
  return {
    id,
    trip_id: tripId,
    day_number: card.day_number,
    content,
    content_sms,
    data: buildBriefData(card),
    delivered_push: false,
    delivered_sms: false,
    created_at: nowIso,
  };
}

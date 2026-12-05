import type { EditCategory, InclusionCategory } from "@/lib/types";

/**
 * Booking edit catalog, shared by the form (client) and the quote engine (server route).
 * This is the "edit rules table" from the architecture doc: structured options only, because
 * the prototype has no supplier APIs. Anything else goes to the Captain through chat.
 */
export interface EditCategoryInfo {
  id: EditCategory;
  label: string;
  blurb: string;
  /** Inclusion categories the traveller can pick as the target; null = whole trip */
  targets: InclusionCategory[] | null;
  targetLabel: string;
}

export const EDIT_CATEGORIES: EditCategoryInfo[] = [
  { id: "room_upgrade", label: "Room upgrade", blurb: "Better room or villa for a stay", targets: ["accommodation"], targetLabel: "Which stay?" },
  { id: "activity_swap", label: "Activity swap", blurb: "Replace an activity with another", targets: ["activity"], targetLabel: "Which activity?" },
  { id: "meal_change", label: "Meal change", blurb: "Dietary or dinner change", targets: ["meal"], targetLabel: "Which meal?" },
  { id: "date_shift", label: "Date shift", blurb: "Move or extend your dates", targets: null, targetLabel: "" },
  { id: "cancellation", label: "Cancel a service", blurb: "See the penalty before you decide", targets: ["activity", "accommodation", "transfer"], targetLabel: "What to cancel?" },
];

export interface EditOption {
  id: string;
  category: EditCategory;
  label: string;
  blurb: string;
}

export const EDIT_OPTIONS: EditOption[] = [
  { id: "pool_villa", category: "room_upgrade", label: "Pool Villa with private plunge pool", blurb: "Same dates, same breakfast plan, bigger room." },
  { id: "family_suite", category: "room_upgrade", label: "Family Suite with connecting rooms", blurb: "Two bedrooms joined by a door." },
  { id: "swing_waterfall", category: "activity_swap", label: "Bali Swing and Tukad Cepung waterfall (half day)", blurb: "Gentler and shorter, private car." },
  { id: "rafting", category: "activity_swap", label: "Ayung River rafting (half day)", blurb: "Lunch at the rafting camp included." },
  { id: "jain_veg", category: "meal_change", label: "Strict Jain meals (no onion, garlic or root vegetables)", blurb: "Free. Applied to the meal you pick." },
  { id: "candlelight_dinner", category: "meal_change", label: "Private candlelight dinner", blurb: "Table for your family, set menu." },
  { id: "plus_one_day", category: "date_shift", label: "Shift the whole trip by +1 day", blurb: "Flights, hotels and transfers all move. Needs 6+ days' notice." },
  { id: "cancel_service", category: "cancellation", label: "Cancel this service", blurb: "Penalty and refund shown before you confirm." },
];

export function optionsFor(category: EditCategory): EditOption[] {
  return EDIT_OPTIONS.filter((o) => o.category === category);
}

export function categoryInfo(id: EditCategory): EditCategoryInfo {
  return EDIT_CATEGORIES.find((c) => c.id === id)!;
}

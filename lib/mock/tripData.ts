/**
 * Mock dataset: the Sharma family's Bali 7N/8D trip (TECHNICAL_ARCHITECTURE.md section 9.4).
 * Shapes match the database schema. All names, numbers and addresses are fictional.
 * IDs are deterministic so static routes (voucher/[id]) and offline caches stay stable.
 */
import type {
  DayCard,
  DayItem,
  DayItemType,
  EmergencyContact,
  EveningBrief,
  Inclusion,
  InclusionCategory,
  ReadinessItem,
  Trip,
  User,
  Voucher,
  VoucherType,
  Weather,
} from "@/lib/types";
import { addDays } from "@/lib/time/dates";
import { buildBrief } from "@/lib/brief";
import { SUPPORT } from "@/lib/config";

export function mkId(ns: number, n: number): string {
  return `${String(ns).padStart(8, "0")}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const NS = { user: 1, trip: 2, inc: 3, day: 4, voucher: 5, ready: 6, contact: 7, brief: 8 } as const;

export const IDS = {
  riya: mkId(NS.user, 1),
  amit: mkId(NS.user, 2),
  captain: mkId(NS.user, 10),
  dutyManager: mkId(NS.user, 11),
  seniorLead: mkId(NS.user, 12),
  trip: mkId(NS.trip, 1),
};

export const BOOKING_ID = "HT-2026-1234";
const STAMP = "2026-11-20T09:00:00.000Z";

export interface TripData {
  users: User[];
  trip: Trip;
  inclusions: Inclusion[];
  dayCards: DayCard[];
  vouchers: Voucher[];
  readinessItems: ReadinessItem[];
  emergencyContacts: EmergencyContact[];
  eveningBriefs: EveningBrief[];
}

// ---------------------------------------------------------------- users
function buildUsers(): User[] {
  return [
    {
      id: IDS.riya,
      email: "riya.sharma@example.com",
      phone: "+91 98765 43210",
      full_name: "Riya Sharma",
      role: "traveller",
      languages: ["Hindi", "English"],
      created_at: STAMP,
      updated_at: STAMP,
    },
    {
      id: IDS.amit,
      email: "amit.sharma@example.com",
      phone: "+91 98765 43211",
      full_name: "Amit Sharma",
      role: "traveller",
      languages: ["Hindi", "English"],
      created_at: STAMP,
      updated_at: STAMP,
    },
    {
      id: IDS.captain,
      email: "aastha.mehra@holidaytribe.example",
      phone: "+91 90000 11001",
      full_name: "Aastha Mehra",
      role: "captain",
      title: "Your Trip Captain",
      languages: ["Hindi", "English", "Bahasa basics"],
      working_hours: { start: "08:00", end: "21:00", timezone: "Asia/Kolkata" },
      created_at: STAMP,
      updated_at: STAMP,
    },
    {
      id: IDS.dutyManager,
      email: "rohan.kapoor@holidaytribe.example",
      phone: "+91 90000 11002",
      full_name: "Rohan Kapoor",
      role: "duty_manager",
      title: "Duty Captain",
      languages: ["Hindi", "English"],
      working_hours: { start: "21:00", end: "08:00", timezone: "Asia/Kolkata" },
      created_at: STAMP,
      updated_at: STAMP,
    },
    {
      id: IDS.seniorLead,
      email: "meera.iyer@holidaytribe.example",
      phone: "+91 90000 11003",
      full_name: "Meera Iyer",
      role: "admin",
      title: "Senior Lead, Guest Experience",
      languages: ["English", "Hindi", "Tamil"],
      created_at: STAMP,
      updated_at: STAMP,
    },
  ];
}

// ---------------------------------------------------------------- day specs
interface IncSpec {
  key: string;
  category: InclusionCategory;
  description: string;
  details?: Inclusion["details"];
  day?: number | null;
}

interface ItemSpec {
  time: string;
  end?: string;
  type: DayItemType;
  title: string;
  description?: string;
  driver?: [string, string];
  local?: string;
  en?: string;
  included?: boolean;
  meal?: { plan: string; veg: boolean };
  voucher?: string;
  inc?: IncSpec;
  incRef?: string;
  paidRisk?: boolean;
}

interface DaySpec {
  title: string;
  weather: Weather;
  items: ItemSpec[];
}

// ---------------------------------------------------------------- destination photos
/** Free Unsplash CDN photos (no API key). next.config.mjs allows images.unsplash.com. */
const unsplash = (id: string) => `https://images.unsplash.com/${id}?w=800&q=80`;

export const BALI_IMAGES = {
  hero: unsplash("photo-1537996194471-e657df975ab4"), // Bali water temple
  day1_ubud: unsplash("photo-1555400038-63f5ba517a47"), // Ubud rice terraces
  day2_temple: unsplash("photo-1604999333679-b86d54738315"), // Bali temple
  day3_beach: unsplash("photo-1573790387438-4da905039392"), // Nusa Penida beach and cliffs
  day4_tanahlot: unsplash("photo-1518548419970-58e3b4079ab2"), // Tanah Lot temple at sunset (transfer day stop)
  day5_diving: unsplash("photo-1544551763-46a013bb70d5"), // Diving and snorkelling
  day6_sunset: unsplash("photo-1507525428034-b723cf961d3e"), // Sunset beach
  day7_beachclub: unsplash("photo-1540541338287-41700207dee6"), // Seminyak-style beach club and pool
  day8_farewell: unsplash("photo-1537953773345-d172ccf13cf1"), // Lempuyang Gates of Heaven
} as const;

/** Day-card backdrops, index 0 = Day 1. */
const DAY_IMAGES: string[] = [
  BALI_IMAGES.day1_ubud,
  BALI_IMAGES.day2_temple,
  BALI_IMAGES.day3_beach,
  BALI_IMAGES.day4_tanahlot,
  BALI_IMAGES.day5_diving,
  BALI_IMAGES.day6_sunset,
  BALI_IMAGES.day7_beachclub,
  BALI_IMAGES.day8_farewell,
];

/**
 * Backdrop for a day. Prefer the card's own image_url, but fall back to the static table so a trip
 * already saved in IndexedDB before images existed still gets photos without a data reset.
 */
export function dayImageUrl(card: Pick<DayCard, "day_number" | "image_url">): string {
  return card.image_url ?? DAY_IMAGES[(card.day_number - 1) % DAY_IMAGES.length] ?? BALI_IMAGES.hero;
}

export function tripImageUrl(trip?: Pick<Trip, "image_url"> | null): string {
  return trip?.image_url ?? BALI_IMAGES.hero;
}

const SRC = "from your booking confirmation";

const UBUD_HOTEL = {
  local: "Jl. Raya Penestanan No. 18, Ubud, Kabupaten Gianyar, Bali 80571",
  en: "Bamboo Ridge Villas Ubud, Penestanan, Ubud",
};
const SEMINYAK_HOTEL = {
  local: "Jl. Kayu Aya No. 52, Seminyak, Kabupaten Badung, Bali 80361",
  en: "Coralbay Seminyak Resort, Kayu Aya, Seminyak",
};

const DAYS: DaySpec[] = [
  {
    title: "Arrival in Bali, Ubud villa",
    weather: { condition: "Partly cloudy", high_c: 31, low_c: 25, rain_chance_pct: 30, note: "Warm and humid on arrival." },
    items: [
      {
        time: "16:40",
        type: "flight",
        title: "Arrive Ngurah Rai Airport (DPS)",
        description: "Flight from Delhi, departs 06:30 IST. Your e-visa and e-tickets are in Vouchers.",
        local: "Bandara Internasional Ngurah Rai, Tuban, Kuta, Kabupaten Badung, Bali 80362",
        en: "Ngurah Rai International Airport, Terminal 3 Arrivals",
        voucher: "flight_out",
        inc: { key: "flight_out", category: "flight", description: "Delhi to Denpasar, economy, 4 travellers", details: { source: SRC, price_inr: 92000 }, day: 1 },
      },
      {
        time: "17:30",
        end: "19:00",
        type: "transfer",
        title: "Private airport pickup to Ubud",
        description: "Your driver waits at Arrivals holding a SHARMA sign. Private car, 4 seats, luggage included.",
        driver: ["Made Wirawan", "+62 812 0000 0101"],
        local: UBUD_HOTEL.local,
        en: UBUD_HOTEL.en,
        voucher: "airport_pickup",
        paidRisk: true,
        inc: { key: "airport_pickup", category: "transfer", description: "Airport to Ubud, private car", details: { source: SRC, private_or_shared: "private", price_inr: 3200 }, day: 1 },
      },
      {
        time: "19:15",
        type: "hotel",
        title: "Check in: Bamboo Ridge Villas, Ubud",
        description: "Deluxe Garden Room, 3 nights. Breakfast included daily.",
        local: UBUD_HOTEL.local,
        en: UBUD_HOTEL.en,
        voucher: "ubud_hotel",
        inc: { key: "ubud_stay", category: "accommodation", description: "Deluxe Garden Room, Ubud, 3 nights", details: { source: SRC, room_type: "Deluxe Garden Room", meal_plan: "Breakfast daily", price_inr: 54000 }, day: 1 },
      },
      {
        time: "20:00",
        end: "21:00",
        type: "meal",
        title: "Welcome dinner at the villa",
        description: "Vegetarian set dinner, prepared for your family.",
        meal: { plan: "Dinner", veg: true },
        inc: { key: "d1_dinner", category: "meal", description: "Day 1 dinner, vegetarian set menu", details: { source: SRC, meal_plan: "Dinner", veg: true }, day: 1 },
      },
    ],
  },
  {
    title: "Rice terraces and holy spring temple",
    weather: { condition: "Sunny spells", high_c: 32, low_c: 25, rain_chance_pct: 20, note: "Best light at the terraces before 11 am." },
    items: [
      {
        time: "07:30",
        end: "08:30",
        type: "meal",
        title: "Breakfast at the villa",
        meal: { plan: "Breakfast", veg: true },
        inc: { key: "d2_bf", category: "meal", description: "Day 2 breakfast, vegetarian options", details: { source: SRC, meal_plan: "Breakfast", veg: true }, day: 2 },
      },
      {
        time: "09:00",
        end: "14:00",
        type: "activity",
        title: "Tegalalang terraces and Tirta Empul temple",
        description: "Private Hindi-speaking guide. Sarong provided at the temple.",
        driver: ["Ketut Arya (guide)", "+62 812 0000 0102"],
        local: "Jl. Raya Tegallalang, Tegallalang, Kabupaten Gianyar, Bali 80561",
        en: "Tegalalang Rice Terrace, Gianyar",
        voucher: "tegalalang_tour",
        paidRisk: true,
        inc: { key: "tegalalang", category: "activity", description: "Private tour: Tegalalang terraces and Tirta Empul", details: { source: SRC, private_or_shared: "private", guide_language: "Hindi", price_inr: 6500 }, day: 2 },
      },
      {
        time: "13:00",
        type: "meal",
        title: "Lunch (not included)",
        description: "Your own choice. Ask your guide for vegetarian warungs; budget around IDR 100,000 per person.",
        meal: { plan: "Lunch", veg: true },
        included: false,
      },
      { time: "16:00", type: "free", title: "Free time at the villa", description: "Pool, spa or a walk through Ubud's art market." },
    ],
  },
  {
    title: "Nusa Penida island day tour",
    weather: { condition: "Sunny, breezy", high_c: 30, low_c: 25, rain_chance_pct: 15, note: "Sea can be choppy before 9 am." },
    items: [
      {
        time: "07:00",
        end: "07:45",
        type: "meal",
        title: "Breakfast at the villa",
        meal: { plan: "Breakfast", veg: true },
        inc: { key: "d3_bf", category: "meal", description: "Day 3 breakfast, vegetarian options", details: { source: SRC, meal_plan: "Breakfast", veg: true }, day: 3 },
      },
      {
        time: "07:45",
        end: "08:45",
        type: "transfer",
        title: "Private pickup to Sanur harbour",
        driver: ["Wayan Sudira", "+62 812 0000 0103"],
        local: "Pelabuhan Sanur, Jl. Hang Tuah, Sanur, Denpasar, Bali 80228",
        en: "Sanur Harbour, Denpasar",
        voucher: "nusa_penida",
        paidRisk: true,
        inc: { key: "d3_transfer", category: "transfer", description: "Ubud to Sanur harbour and back, private car", details: { source: SRC, private_or_shared: "private" }, day: 3 },
      },
      {
        time: "09:00",
        end: "16:30",
        type: "activity",
        title: "Nusa Penida: Kelingking Beach and Angel's Billabong",
        description: "Fast boat (shared) plus private car and guide on the island. Lunch included.",
        driver: ["Komang Ari (island guide)", "+62 812 0000 0104"],
        local: "Pantai Kelingking, Desa Bunga Mekar, Nusa Penida, Klungkung, Bali 80771",
        en: "Kelingking Beach, Nusa Penida",
        voucher: "nusa_penida",
        paidRisk: true,
        inc: { key: "nusa_penida", category: "activity", description: "Nusa Penida day tour: fast boat shared, island car private", details: { source: SRC, private_or_shared: "private", guide_language: "English", price_inr: 14500 }, day: 3 },
      },
      {
        time: "12:30",
        end: "13:30",
        type: "meal",
        title: "Lunch at the cliff restaurant",
        description: "Vegetarian and non-vegetarian options. Included in your tour.",
        meal: { plan: "Lunch", veg: true },
        inc: { key: "d3_lunch", category: "meal", description: "Day 3 lunch on Nusa Penida (veg options)", details: { source: SRC, meal_plan: "Lunch", veg: true }, day: 3 },
      },
      { time: "19:30", type: "free", title: "Dinner on your own", description: "Not included. Your Captain can suggest vegetarian places near the villa." },
    ],
  },
  {
    title: "Ubud to Seminyak beach resort",
    weather: { condition: "Warm, clear", high_c: 32, low_c: 26, rain_chance_pct: 20, note: "Great beach weather from the afternoon." },
    items: [
      {
        time: "08:00",
        end: "09:00",
        type: "meal",
        title: "Breakfast at the villa",
        meal: { plan: "Breakfast", veg: true },
        inc: { key: "d4_bf", category: "meal", description: "Day 4 breakfast, vegetarian options", details: { source: SRC, meal_plan: "Breakfast", veg: true }, day: 4 },
      },
      {
        time: "11:00",
        type: "hotel",
        title: "Check out: Bamboo Ridge Villas, Ubud",
        description: "Your luggage will be loaded by the driver. No extra charges at checkout; incidentals only.",
        local: UBUD_HOTEL.local,
        en: UBUD_HOTEL.en,
        incRef: "ubud_stay",
        paidRisk: true,
      },
      {
        time: "11:30",
        end: "13:30",
        type: "transfer",
        title: "Private transfer Ubud to Seminyak",
        description: "Stop at Tanah Lot temple viewpoint on the way (30 minutes).",
        driver: ["Made Wirawan", "+62 812 0000 0101"],
        local: SEMINYAK_HOTEL.local,
        en: SEMINYAK_HOTEL.en,
        voucher: "ubud_seminyak_transfer",
        paidRisk: true,
        inc: { key: "ubud_sem", category: "transfer", description: "Ubud to Seminyak, private car with Tanah Lot stop", details: { source: SRC, private_or_shared: "private", price_inr: 3800 }, day: 4 },
      },
      {
        time: "14:00",
        type: "hotel",
        title: "Check in: Coralbay Seminyak Resort",
        description: "Family Room with garden view, 4 nights. Breakfast included.",
        local: SEMINYAK_HOTEL.local,
        en: SEMINYAK_HOTEL.en,
        voucher: "seminyak_hotel",
        inc: { key: "sem_stay", category: "accommodation", description: "Family Room garden view, Seminyak, 4 nights", details: { source: SRC, room_type: "Family Room, garden view", meal_plan: "Breakfast daily", price_inr: 86000 }, day: 4 },
      },
      { time: "18:30", type: "free", title: "Sunset at Seminyak beach", description: "Ten minutes' walk from the resort." },
    ],
  },
  {
    title: "Tanjung Benoa water sports",
    weather: { condition: "Mostly sunny", high_c: 31, low_c: 26, rain_chance_pct: 25, note: "Calmest sea in the morning." },
    items: [
      {
        time: "07:30",
        end: "08:30",
        type: "meal",
        title: "Breakfast at the resort",
        meal: { plan: "Breakfast", veg: true },
        inc: { key: "d5_bf", category: "meal", description: "Day 5 breakfast, vegetarian options", details: { source: SRC, meal_plan: "Breakfast", veg: true }, day: 5 },
      },
      {
        time: "09:30",
        end: "13:00",
        type: "activity",
        title: "Tanjung Benoa water sports package",
        description: "Banana boat, jet ski and parasailing for the family. Safety briefing and life jackets included.",
        driver: ["Komang Adi", "+62 812 0000 0105"],
        local: "Jl. Pratama, Tanjung Benoa, Kuta Selatan, Kabupaten Badung, Bali 80363",
        en: "Tanjung Benoa Beach, Nusa Dua",
        voucher: "water_sports",
        paidRisk: true,
        inc: { key: "water_sports", category: "activity", description: "Tanjung Benoa water sports package, shared boat", details: { source: SRC, private_or_shared: "shared", price_inr: 7800 }, day: 5 },
      },
      { time: "17:00", type: "free", title: "Spa or pool time", description: "Your resort spa credit is not part of this booking." },
    ],
  },
  {
    title: "Uluwatu temple, Kecak dance and Jimbaran dinner",
    weather: { condition: "Clear evening", high_c: 31, low_c: 25, rain_chance_pct: 10, note: "Sunset around 6:15 pm." },
    items: [
      {
        time: "07:30",
        end: "08:30",
        type: "meal",
        title: "Breakfast at the resort",
        meal: { plan: "Breakfast", veg: true },
        inc: { key: "d6_bf", category: "meal", description: "Day 6 breakfast, vegetarian options", details: { source: SRC, meal_plan: "Breakfast", veg: true }, day: 6 },
      },
      {
        time: "15:00",
        end: "18:30",
        type: "activity",
        title: "Uluwatu Temple and Kecak fire dance",
        description: "Private car with driver. Dance ticket included. Keep sunglasses and bags safe from the monkeys.",
        driver: ["Putu Dharma", "+62 812 0000 0106"],
        local: "Pura Luhur Uluwatu, Pecatu, Kuta Selatan, Kabupaten Badung, Bali 80361",
        en: "Uluwatu Temple, Pecatu",
        voucher: "uluwatu_kecak",
        paidRisk: true,
        inc: { key: "uluwatu", category: "activity", description: "Uluwatu temple and Kecak dance tickets, private car", details: { source: SRC, private_or_shared: "private", price_inr: 5200 }, day: 6 },
      },
      {
        time: "19:00",
        end: "20:30",
        type: "meal",
        title: "Seafood dinner at Jimbaran Bay",
        description: "Vegetarian platter arranged for your family. Included.",
        meal: { plan: "Dinner", veg: true },
        paidRisk: true,
        inc: { key: "d6_dinner", category: "meal", description: "Day 6 dinner at Jimbaran, vegetarian platter", details: { source: SRC, meal_plan: "Dinner", veg: true, price_inr: 6000 }, day: 6 },
      },
    ],
  },
  {
    title: "Free day in Seminyak",
    weather: { condition: "Scattered showers", high_c: 30, low_c: 25, rain_chance_pct: 55, note: "Afternoon showers possible; pack a rain jacket." },
    items: [
      {
        time: "07:30",
        end: "08:30",
        type: "meal",
        title: "Breakfast at the resort",
        meal: { plan: "Breakfast", veg: true },
        inc: { key: "d7_bf", category: "meal", description: "Day 7 breakfast, vegetarian options", details: { source: SRC, meal_plan: "Breakfast", veg: true }, day: 7 },
      },
      { time: "10:00", type: "free", title: "Free day", description: "Shopping on Jl. Kayu Aya, beach club or a spa treatment. Ask your Captain for ideas." },
      { time: "19:00", type: "free", title: "Farewell dinner (own arrangement)", description: "Not included. Reservations can be requested via your Captain." },
    ],
  },
  {
    title: "Departure day",
    weather: { condition: "Partly cloudy", high_c: 31, low_c: 25, rain_chance_pct: 30, note: "Dry roads to the airport." },
    items: [
      {
        time: "08:00",
        end: "09:00",
        type: "meal",
        title: "Breakfast at the resort",
        meal: { plan: "Breakfast", veg: true },
        inc: { key: "d8_bf", category: "meal", description: "Day 8 breakfast, vegetarian options", details: { source: SRC, meal_plan: "Breakfast", veg: true }, day: 8 },
      },
      {
        time: "11:00",
        type: "hotel",
        title: "Check out: Coralbay Seminyak Resort",
        description: "Late checkout is not included. Settle incidentals only.",
        local: SEMINYAK_HOTEL.local,
        en: SEMINYAK_HOTEL.en,
        incRef: "sem_stay",
        paidRisk: true,
      },
      {
        time: "13:30",
        end: "14:45",
        type: "transfer",
        title: "Private transfer to airport",
        driver: ["Made Wirawan", "+62 812 0000 0101"],
        local: "Bandara Internasional Ngurah Rai, Tuban, Kuta, Kabupaten Badung, Bali 80362",
        en: "Ngurah Rai International Airport, Terminal 3 Departures",
        voucher: "departure_transfer",
        paidRisk: true,
        inc: { key: "dep_transfer", category: "transfer", description: "Seminyak to airport, private car", details: { source: SRC, private_or_shared: "private", price_inr: 2800 }, day: 8 },
      },
      {
        time: "17:50",
        type: "flight",
        title: "Flight home: Denpasar to Delhi",
        description: "Check-in closes at 15:50. Your e-ticket is in Vouchers.",
        local: "Bandara Internasional Ngurah Rai, Tuban, Kuta, Kabupaten Badung, Bali 80362",
        en: "Ngurah Rai International Airport, Terminal 3 Departures",
        voucher: "flight_back",
        inc: { key: "flight_back", category: "flight", description: "Denpasar to Delhi, economy, 4 travellers", details: { source: SRC, price_inr: 88000 }, day: 8 },
      },
    ],
  },
];

// ---------------------------------------------------------------- voucher specs
interface VoucherSpec {
  key: string;
  title: string;
  type: VoucherType;
  day: number | null;
  supplier: string;
  contact?: [string, string];
  local?: string;
  en?: string;
  time?: string;
  notes?: string;
  pending?: string;
  inc?: string; // inclusion key
}

const VOUCHERS: VoucherSpec[] = [
  { key: "visa_voa", title: "Indonesia e-Visa on Arrival", type: "visa", day: 1, supplier: "Government of Indonesia (e-VOA)", notes: "Approved for 4 travellers. Show the QR at immigration. Passports must be valid for 6+ months." },
  { key: "flight_out", title: "E-ticket: Delhi to Denpasar", type: "ticket", day: 1, supplier: "Airline e-ticket", time: "06:30", notes: "Departs Delhi 06:30 IST, arrives Denpasar 16:40 WITA. 20 kg checked baggage per traveller.", inc: "flight_out" },
  { key: "airport_pickup", title: "Airport pickup: DPS to Ubud", type: "transfer", day: 1, supplier: "Bali Roads Private Transfers", contact: ["Made Wirawan", "+62 812 0000 0101"], local: UBUD_HOTEL.local, en: UBUD_HOTEL.en, time: "17:30", notes: "Driver holds a SHARMA sign at Arrivals. Free waiting time: 60 minutes after landing.", inc: "airport_pickup" },
  { key: "ubud_hotel", title: "Hotel voucher: Bamboo Ridge Villas Ubud", type: "voucher", day: 1, supplier: "Bamboo Ridge Villas", contact: ["Front desk", "+62 361 000 0200"], local: UBUD_HOTEL.local, en: UBUD_HOTEL.en, time: "19:15", notes: "3 nights, Deluxe Garden Room, breakfast daily. Pre-paid in full. Only incidentals payable on site.", inc: "ubud_stay" },
  { key: "tegalalang_tour", title: "Tour voucher: Tegalalang and Tirta Empul", type: "voucher", day: 2, supplier: "Ubud Cultural Tours", contact: ["Ketut Arya", "+62 812 0000 0102"], local: "Jl. Raya Tegallalang, Tegallalang, Kabupaten Gianyar, Bali 80561", en: "Tegalalang Rice Terrace, Gianyar", time: "09:00", notes: "Private guide (Hindi), car, temple sarongs and donations included. Entry tickets are prepaid.", inc: "tegalalang" },
  { key: "nusa_penida", title: "Tour voucher: Nusa Penida day trip", type: "voucher", day: 3, supplier: "Blue Horizon Island Tours", contact: ["Wayan Sudira", "+62 812 0000 0103"], local: "Pelabuhan Sanur, Jl. Hang Tuah, Sanur, Denpasar, Bali 80228", en: "Sanur Harbour, Denpasar", time: "07:45", notes: "Return fast boat (shared), private island car and English-speaking guide, lunch and entry tickets included.", inc: "nusa_penida" },
  { key: "ubud_seminyak_transfer", title: "Transfer voucher: Ubud to Seminyak", type: "transfer", day: 4, supplier: "Bali Roads Private Transfers", contact: ["Made Wirawan", "+62 812 0000 0101"], local: SEMINYAK_HOTEL.local, en: SEMINYAK_HOTEL.en, time: "11:30", notes: "Private car. Includes a 30 minute stop at Tanah Lot viewpoint.", inc: "ubud_sem" },
  { key: "seminyak_hotel", title: "Hotel voucher: Coralbay Seminyak Resort", type: "voucher", day: 4, supplier: "Coralbay Resorts", contact: ["Reservations", "+62 361 000 0300"], local: SEMINYAK_HOTEL.local, en: SEMINYAK_HOTEL.en, time: "14:00", notes: "4 nights, Family Room garden view, breakfast daily. Pre-paid in full.", inc: "sem_stay" },
  { key: "water_sports", title: "Activity voucher: Tanjung Benoa water sports", type: "voucher", day: 5, supplier: "Benoa Marine Adventures", contact: ["Komang Adi", "+62 812 0000 0105"], local: "Jl. Pratama, Tanjung Benoa, Kuta Selatan, Kabupaten Badung, Bali 80363", en: "Tanjung Benoa Beach, Nusa Dua", time: "09:30", notes: "Banana boat, jet ski and parasailing for 4. Life jackets and safety briefing included.", pending: "The supplier has not yet issued the QR voucher for your 9:30 am slot. Captain Aastha is chasing it and it must be in your app before you leave. You do not need to do anything.", inc: "water_sports" },
  { key: "uluwatu_kecak", title: "Ticket: Uluwatu Temple and Kecak dance", type: "ticket", day: 6, supplier: "Uluwatu Heritage Tours", contact: ["Putu Dharma", "+62 812 0000 0106"], local: "Pura Luhur Uluwatu, Pecatu, Kuta Selatan, Kabupaten Badung, Bali 80361", en: "Uluwatu Temple, Pecatu", time: "15:00", notes: "Temple entry and Kecak dance tickets for 4. Private car with driver.", inc: "uluwatu" },
  { key: "departure_transfer", title: "Transfer voucher: Seminyak to airport", type: "transfer", day: 8, supplier: "Bali Roads Private Transfers", contact: ["Made Wirawan", "+62 812 0000 0101"], local: "Bandara Internasional Ngurah Rai, Tuban, Kuta, Kabupaten Badung, Bali 80362", en: "Ngurah Rai International Airport, Terminal 3 Departures", time: "13:30", notes: "Private car. Please be in the lobby at 13:20.", inc: "dep_transfer" },
  { key: "flight_back", title: "E-ticket: Denpasar to Delhi", type: "ticket", day: 8, supplier: "Airline e-ticket", time: "17:50", notes: "Departs Denpasar 17:50 WITA. Check-in closes 15:50.", inc: "flight_back" },
  { key: "insurance", title: "Travel insurance policy", type: "insurance", day: null, supplier: "SafeVoyage Travel Insurance", contact: ["24x7 claims line", "+91 80 4000 0911"], notes: "Medical cover up to USD 100,000 per traveller, trip interruption and baggage cover. Policy covers 4 travellers." },
];

// ---------------------------------------------------------------- builder
export function buildTripData(startYmd: string, nowIso: string): TripData {
  const endYmd = addDays(startYmd, DAYS.length - 1);
  const captainName = "Aastha Mehra";

  const incIdByKey = new Map<string, string>();
  const inclusions: Inclusion[] = [];
  let incCounter = 1;
  const addInclusion = (spec: IncSpec) => {
    if (incIdByKey.has(spec.key)) return incIdByKey.get(spec.key)!;
    const id = mkId(NS.inc, incCounter++);
    incIdByKey.set(spec.key, id);
    inclusions.push({
      id,
      trip_id: IDS.trip,
      day_number: spec.day ?? null,
      category: spec.category,
      description: spec.description,
      details: { source: SRC, ...spec.details },
      locked_at: STAMP,
      traveller_confirmed: null,
      created_at: STAMP,
    });
    return id;
  };

  // Trip-wide inclusions
  const insuranceIncId = addInclusion({
    key: "insurance",
    category: "insurance",
    description: "Travel insurance for 4 travellers",
    details: { source: SRC, price_inr: 4200 },
    day: null,
  });
  const visaIncId = addInclusion({
    key: "visa",
    category: "visa",
    description: "Indonesia e-Visa on Arrival for 4 travellers",
    details: { source: SRC, price_inr: 2400 },
    day: null,
  });

  // Vouchers (ids first so day items can reference them)
  const voucherIdByKey = new Map<string, string>();
  VOUCHERS.forEach((v, i) => voucherIdByKey.set(v.key, mkId(NS.voucher, i + 1)));

  // Day cards (and the inclusions they imply)
  const dayCards: DayCard[] = DAYS.map((spec, idx) => {
    const dayNumber = idx + 1;
    const date = addDays(startYmd, idx);
    const items: DayItem[] = spec.items.map((it, itemIdx) => {
      let inclusionId: string | undefined;
      if (it.inc) inclusionId = addInclusion({ ...it.inc, day: it.inc.day ?? dayNumber });
      else if (it.incRef) inclusionId = incIdByKey.get(it.incRef);
      return {
        id: mkId(NS.day, dayNumber * 100 + itemIdx + 1),
        time: it.time,
        end_time: it.end,
        type: it.type,
        title: it.title,
        description: it.description,
        driver_name: it.driver?.[0],
        driver_phone: it.driver?.[1],
        address_local_script: it.local,
        address_english: it.en,
        included: it.included ?? (it.type !== "free"),
        meal: it.meal,
        voucher_id: it.voucher ? voucherIdByKey.get(it.voucher) : undefined,
        inclusion_id: inclusionId,
        already_paid_risk: it.paidRisk,
      };
    });
    return {
      id: mkId(NS.day, dayNumber),
      trip_id: IDS.trip,
      day_number: dayNumber,
      date,
      title: spec.title,
      image_url: DAY_IMAGES[idx],
      weather_summary: `${spec.weather.condition}, ${spec.weather.low_c} to ${spec.weather.high_c} C, ${spec.weather.rain_chance_pct}% chance of rain`,
      weather: spec.weather,
      items,
      already_paid_note:
        "Everything on this card is already paid to Holiday Tribe (booking " +
        BOOKING_ID +
        "). Please do not charge extra. If there is a problem, call our 24x7 line.",
      created_at: STAMP,
      updated_at: STAMP,
    };
  });

  const vouchers: Voucher[] = VOUCHERS.map((v) => {
    const id = voucherIdByKey.get(v.key)!;
    const ref = `HTV-${v.key.toUpperCase().replace(/_/g, "").slice(0, 6)}-${String(1000 + voucherIdByKey.size + VOUCHERS.indexOf(v) * 37)}`;
    const incId =
      v.key === "insurance" ? insuranceIncId : v.key === "visa_voa" ? visaIncId : v.inc ? incIdByKey.get(v.inc) : undefined;
    return {
      id,
      trip_id: IDS.trip,
      inclusion_id: incId,
      day_number: v.day,
      title: v.title,
      type: v.type,
      qr_data: v.pending ? undefined : `HT|${BOOKING_ID}|${ref}|${v.key}`,
      status: v.pending ? "pending" : "ready",
      meta: {
        reference: ref,
        supplier: v.supplier,
        pax: 4,
        contact_name: v.contact?.[0],
        contact_phone: v.contact?.[1],
        address_local_script: v.local,
        address_english: v.en,
        time: v.time,
        notes: v.notes,
        version: 1,
        pending_reason: v.pending,
      },
      created_at: STAMP,
      updated_at: STAMP,
    };
  });

  const readiness = (n: number, category: ReadinessItem["category"], label: string, status: ReadinessItem["status"], note?: string): ReadinessItem => ({
    id: mkId(NS.ready, n),
    trip_id: IDS.trip,
    category,
    label,
    status,
    note,
    updated_at: STAMP,
  });

  const readinessItems: ReadinessItem[] = [
    readiness(1, "visa", "Indonesia e-Visa on Arrival (4 travellers)", "ready", "Approved. QR is in Vouchers."),
    readiness(2, "flights", "Outbound: Delhi to Denpasar", "ready"),
    readiness(3, "flights", "Return: Denpasar to Delhi", "ready"),
    readiness(4, "hotels", "Ubud villa, 3 nights", "ready", "Confirmed by hotel."),
    readiness(5, "hotels", "Seminyak resort, 4 nights", "ready", "Confirmed by hotel."),
    readiness(6, "transfers", "Airport pickup", "ready"),
    readiness(7, "transfers", "Ubud to Seminyak transfer", "ready"),
    readiness(8, "transfers", "Departure transfer", "ready"),
    readiness(9, "activities", "Tegalalang and Tirta Empul tour", "ready"),
    readiness(10, "activities", "Nusa Penida day tour", "ready"),
    readiness(11, "activities", "Tanjung Benoa water sports", "in_progress", "Voucher awaiting supplier. Captain Aastha is on it."),
    readiness(12, "activities", "Uluwatu and Kecak dance tickets", "ready"),
    readiness(13, "insurance_forex", "Travel insurance policy", "ready"),
    readiness(14, "insurance_forex", "Forex card loaded", "ready"),
  ];

  const emergencyContacts: EmergencyContact[] = [
    { id: mkId(NS.contact, 1), trip_id: IDS.trip, label: "Holiday Tribe 24x7 support", phone: SUPPORT.phone24x7, kind: "support", note: "Printed on every day card. Works from India and Bali (international rates may apply).", sort: 1 },
    { id: mkId(NS.contact, 2), trip_id: IDS.trip, label: "Captain Aastha Mehra", phone: "+91 90000 11001", kind: "captain", note: "8 am to 9 pm IST. Duty Captain Rohan covers nights.", sort: 2 },
    { id: mkId(NS.contact, 3), trip_id: IDS.trip, label: "Duty Captain Rohan Kapoor", phone: "+91 90000 11002", kind: "captain", note: "9 pm to 8 am IST", sort: 3 },
    { id: mkId(NS.contact, 4), trip_id: IDS.trip, label: "Indonesia emergency (any)", phone: "112", kind: "local_emergency", note: "General emergency number", sort: 4 },
    { id: mkId(NS.contact, 5), trip_id: IDS.trip, label: "Police", phone: "110", kind: "local_emergency", sort: 5 },
    { id: mkId(NS.contact, 6), trip_id: IDS.trip, label: "Ambulance", phone: "118", kind: "local_emergency", sort: 6 },
    { id: mkId(NS.contact, 7), trip_id: IDS.trip, label: "Fire", phone: "113", kind: "local_emergency", sort: 7 },
    { id: mkId(NS.contact, 8), trip_id: IDS.trip, label: "Bamboo Ridge Villas (Ubud) front desk", phone: "+62 361 000 0200", kind: "hotel", sort: 8 },
    { id: mkId(NS.contact, 9), trip_id: IDS.trip, label: "Coralbay Seminyak reservations", phone: "+62 361 000 0300", kind: "hotel", sort: 9 },
    { id: mkId(NS.contact, 10), trip_id: IDS.trip, label: "Travel insurance 24x7 claims", phone: "+91 80 4000 0911", kind: "support", sort: 10 },
  ];

  const trip: Trip = {
    id: IDS.trip,
    booking_id: BOOKING_ID,
    destination: "Bali, Indonesia",
    title: "Bali 7N/8D",
    start_date: startYmd,
    end_date: endYmd,
    traveller_count: 4,
    status: "upcoming",
    captain_id: IDS.captain,
    duty_captain_id: IDS.dutyManager,
    timezone: "Asia/Makassar",
    image_url: BALI_IMAGES.hero,
    trip_type: "family",
    trip_pack_ready: false,
    meta: {
      traveller_names: ["Riya Sharma", "Amit Sharma", "Aarav Sharma (8)", "Kamala Sharma"],
      total_paid_inr: 285000,
      support_phone_24x7: SUPPORT.phone24x7,
      sos_sms_number: SUPPORT.sosSmsNumber,
      sos_sms_keyword: SUPPORT.sosKeyword,
      hotel_address_local: UBUD_HOTEL.local,
    },
    created_at: STAMP,
    updated_at: nowIso,
  };

  const eveningBriefs: EveningBrief[] = dayCards.map((card) =>
    buildBrief(IDS.trip, card, captainName, mkId(NS.brief, card.day_number), STAMP),
  );

  return {
    users: buildUsers(),
    trip,
    inclusions,
    dayCards,
    vouchers,
    readinessItems,
    emergencyContacts,
    eveningBriefs,
  };
}

/** Static list for generateStaticParams (ids are deterministic). */
export function allVoucherIds(): string[] {
  return VOUCHERS.map((_, i) => mkId(NS.voucher, i + 1));
}

export const TRIP_DAY_COUNT = DAYS.length;

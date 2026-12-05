/**
 * Domain types. These mirror the 14-table PostgreSQL schema in
 * holidaytribe-intel/TECHNICAL_ARCHITECTURE.md section 3.
 *
 * Prototype extensions beyond the DDL are marked `// ext:` so they are easy to find
 * and can be folded into real migrations later.
 */

export type Severity = 1 | 2 | 3 | 4;
export type Role = "traveller" | "captain" | "duty_manager" | "admin";

export interface User {
  id: string;
  email?: string;
  phone?: string;
  full_name: string;
  role: Role;
  avatar_url?: string;
  languages?: string[];
  title?: string; // ext: "Trip Captain", "Duty Manager", "Senior Lead"
  working_hours?: { start: string; end: string; timezone: string }; // ext: captain card
  created_at: string;
  updated_at: string;
}

export type TripStatus = "upcoming" | "active" | "completed" | "cancelled";

export interface TripMeta {
  traveller_names: string[];
  total_paid_inr: number;
  support_phone_24x7: string;
  sos_sms_number: string;
  sos_sms_keyword: string;
  hotel_address_local: string;
}

export interface Trip {
  id: string;
  booking_id: string;
  destination: string;
  title: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;
  traveller_count: number;
  status: TripStatus;
  captain_id: string;
  duty_captain_id: string; // ext: hand-off transparency
  timezone: string;
  image_url?: string; // destination backdrop (hero)
  /** who is travelling: drives the Side Quests suggestions. Missing on older saved trips (treated as "family"). */
  trip_type?: "couple" | "solo" | "family" | "friends";
  trip_pack_ready: boolean;
  trip_pack_ready_at?: string;
  meta: TripMeta; // ext
  created_at: string;
  updated_at: string;
}

export type InclusionCategory =
  | "accommodation"
  | "transfer"
  | "activity"
  | "meal"
  | "flight"
  | "visa"
  | "insurance"
  | "guide"
  | "other";

export interface Inclusion {
  id: string;
  trip_id: string;
  day_number: number | null;
  category: InclusionCategory;
  description: string;
  details: {
    source?: string;
    private_or_shared?: "private" | "shared";
    meal_plan?: string;
    veg?: boolean;
    room_type?: string;
    guide_language?: string;
    price_inr?: number;
    version?: number;
    [k: string]: unknown;
  };
  locked_at: string;
  traveller_confirmed: boolean | null;
  confirmed_at?: string;
  created_at: string;
}

export type DayItemType = "flight" | "transfer" | "activity" | "meal" | "hotel" | "free";

export interface DayItem {
  id: string;
  time: string; // HH:mm local destination time
  end_time?: string;
  type: DayItemType;
  title: string;
  description?: string;
  driver_name?: string;
  driver_phone?: string;
  address_local_script?: string;
  address_english?: string;
  included: boolean;
  meal?: { plan: string; veg: boolean };
  voucher_id?: string;
  inclusion_id?: string;
  already_paid_risk?: boolean; // ext: evening brief "already paid" reminder
}

export interface Weather {
  condition: string;
  high_c: number;
  low_c: number;
  rain_chance_pct: number;
  note?: string;
}

export interface DayCard {
  id: string;
  trip_id: string;
  day_number: number;
  date: string;
  title: string;
  image_url?: string; // location backdrop for the day
  weather_summary: string;
  weather: Weather; // ext (static in prototype, no weather API)
  items: DayItem[];
  already_paid_note: string;
  created_at: string;
  updated_at: string;
}

export type VoucherType = "voucher" | "ticket" | "visa" | "insurance" | "transfer" | "other";
export type VoucherStatus = "pending" | "ready" | "expired" | "cancelled";

export interface Voucher {
  id: string;
  trip_id: string;
  inclusion_id?: string;
  day_number: number | null;
  title: string;
  type: VoucherType;
  file_url?: string;
  file_hash?: string;
  qr_data?: string;
  status: VoucherStatus;
  meta: {
    // ext: details shown on Voucher Detail
    reference: string;
    supplier: string;
    pax: number;
    contact_name?: string;
    contact_phone?: string;
    address_local_script?: string;
    address_english?: string;
    time?: string;
    notes?: string;
    version: number;
    pending_reason?: string;
  };
  created_at: string;
  updated_at: string;
}

export interface VoucherFile {
  voucher_id: string;
  blob: Blob;
  content_type: string;
  downloaded_at: string;
}

export type ReadinessCategory =
  | "visa"
  | "flights"
  | "hotels"
  | "transfers"
  | "activities"
  | "insurance_forex";
export type ReadinessStatus = "pending" | "in_progress" | "ready" | "issue";

export interface ReadinessItem {
  id: string;
  trip_id: string;
  category: ReadinessCategory;
  label: string;
  status: ReadinessStatus;
  note?: string;
  updated_at: string;
}

export type CaseStatus = "open" | "acknowledged" | "in_progress" | "resolved" | "closed";
export type CaseChannel = "app" | "sms" | "whatsapp" | "call";
/**
 * How the simulated ops team behaves for NEW cases.
 * manual = nobody responds automatically; a human drives the case from the Captain Console.
 */
export type SimMode = "normal" | "captain_unreachable" | "nobody_answers" | "manual";
export type CaseSource = "sos" | "chat" | "feedback" | "handoff" | "voucher" | "promise";

export interface Case {
  id: string;
  trip_id: string;
  reporter_id: string;
  severity: Severity;
  title: string;
  description?: string;
  status: CaseStatus;
  owner_id?: string;
  sla_first_response_s: number; // DDL uses INTERVAL; seconds on the client
  sla_resolution_s: number;
  first_responded_at?: string;
  resolved_at?: string;
  resolution_note?: string;
  compensation_offered?: string;
  traveller_rating?: number;
  escalation_level: number; // 0 captain, 1 duty manager, 2 senior lead
  escalated_at?: string;
  location_lat?: number;
  location_lng?: number;
  channel: CaseChannel;
  created_at: string;
  updated_at: string;
  // ext
  source: CaseSource;
  synced: boolean;
  server_received_at?: string; // SLA clocks start here
  sim_mode: SimMode;
  traveller_thumb?: "up" | "down";
}

export type CaseEventType =
  | "created"
  | "acknowledged"
  | "assigned"
  | "update"
  | "supplier_contacted"
  | "escalated"
  | "resolved"
  | "closed"
  | "traveller_feedback"
  | "sms_sent"
  | "call_made";

export interface CaseEvent {
  id: string;
  case_id: string;
  event_type: CaseEventType;
  actor_id?: string;
  description: string;
  metadata: {
    script_key?: string;
    simulated?: boolean;
    by_console?: boolean;
    operator?: string;
    eta?: string;
    [k: string]: unknown;
  };
  created_at: string;
}

export type SenderType = "traveller" | "captain" | "avni" | "system";

export interface Message {
  id: string;
  trip_id: string;
  case_id?: string;
  sender_type: SenderType;
  sender_id?: string;
  content: string;
  metadata: {
    severity?: Severity;
    tools_used?: string[];
    source?: string;
    quick_replies?: string[];
    escalation?: { severity: Severity; case_id?: string; offline?: boolean };
    local_only?: boolean;
    [k: string]: unknown;
  };
  read_at?: string;
  synced: boolean;
  created_at: string;
}

export type FeedbackRating = "up" | "down";

export interface Feedback {
  id: string;
  trip_id: string;
  user_id: string;
  inclusion_id?: string;
  day_number: number | null;
  service_type: string;
  rating: FeedbackRating;
  tags: string[];
  comment?: string;
  triggered_case_id?: string;
  synced: boolean;
  created_at: string;
  // ext
  item_id?: string;
  item_title?: string;
}

export interface Review {
  id: string;
  trip_id: string;
  user_id: string;
  rating: number;
  body?: string;
  captain_thanked: boolean;
  verified: boolean;
  published: boolean;
  synced: boolean;
  created_at: string;
}

export interface Referral {
  id: string;
  referrer_id: string;
  trip_id: string;
  captain_id?: string;
  referral_code: string;
  channel: "travel_circle" | "thank_captain" | "share_link";
  clicked_count: number;
  converted: boolean;
  created_at: string;
}

export interface EveningBrief {
  id: string;
  trip_id: string;
  day_number: number; // the day the brief describes (tomorrow)
  content: string;
  content_sms: string;
  data: {
    weather: string;
    pickups: { time: string; title: string; driver_name?: string; driver_phone?: string }[];
    meals: { label: string; included: boolean; veg: boolean }[];
    carry_items: string[];
    already_paid: string[];
  };
  delivered_push: boolean;
  delivered_sms: boolean;
  delivered_at?: string;
  created_at: string;
}

export type EditCategory =
  | "room_upgrade"
  | "date_shift"
  | "activity_swap"
  | "meal_change"
  | "cancellation";

export type EditStatus =
  | "pending"
  | "quoted"
  | "accepted"
  | "rejected"
  | "applied"
  | "expired"
  | "unavailable" // ext
  | "processing"; // ext

export interface PromiseChange {
  label: string;
  from: string;
  to: string;
}

export interface EditQuote {
  option_id: string;
  title: string;
  old_price_inr: number;
  new_price_inr: number;
  difference_inr: number; // + traveller pays more, - traveller is refunded
  refundability: "refundable" | "non_refundable" | "partly";
  refundability_note: string;
  hold_minutes: number;
  promise_changes: PromiseChange[];
  cancellation?: {
    policy: string;
    penalty_inr: number;
    refund_inr: number;
    refund_timeline: string;
    visa_protect: string;
  };
  availability_checked_at: string;
  supplier_note: string;
}

export interface EditRequest {
  id: string;
  trip_id: string;
  user_id: string;
  edit_type: "self_serve" | "self_serve_confirm" | "agent_led" | "agent_only";
  description: string;
  old_value?: Record<string, unknown>;
  new_value?: Record<string, unknown>;
  price_difference_cents?: number;
  currency: string;
  price_held_until?: string;
  status: EditStatus;
  applied_at?: string;
  created_at: string;
  updated_at: string;
  // ext
  category: EditCategory;
  option_id: string;
  target_inclusion_id?: string;
  target_day_number?: number | null;
  quote?: EditQuote;
  quote_token?: string;
  unavailable_reason?: string;
  accepted_at?: string;
  payment_ref?: string;
  decline_reason?: string;
  /** true when created while ops is in manual mode: waits for approval in the Captain Console */
  manual_review?: boolean;
  decided_by?: string;
}

export type SyncEntity = "feedback" | "message" | "case" | "review" | "promise_confirm";

export interface SyncQueueItem {
  id: string; // client_id
  user_id: string;
  trip_id: string;
  entity_type: SyncEntity;
  entity_id: string;
  payload: Record<string, unknown>;
  status: "pending" | "syncing" | "synced" | "failed";
  retry_count: number;
  error_message?: string;
  created_at: string;
  synced_at?: string;
}

export interface EmergencyContact {
  id: string;
  trip_id: string;
  label: string;
  phone: string;
  kind: "captain" | "support" | "local_emergency" | "hotel";
  note?: string;
  sort: number;
}

export interface TripTimelineEntry {
  id: string;
  at: string;
  kind: "case" | "edit" | "feedback" | "handoff" | "promise" | "system";
  title: string;
  detail?: string;
  href?: string;
}

// ---------------------------------------------------------------- add-ons, surprises, memories (prototype extensions)
/** A traveller request that is saved on the device. Nothing is booked or sent to a Captain yet (no backend queue for these). */
export type TravellerRequestType = "addon" | "surprise" | "pro_reel";

export interface TravellerRequest {
  id: string;
  trip_id: string;
  type: TravellerRequestType;
  /** stable key, e.g. the activity id, so the same add-on cannot be requested twice */
  ref: string;
  title: string;
  day_number?: number | null;
  details: Record<string, string | number | null>;
  status: "saved_on_device" | "cancelled";
  created_at: string;
}

export type MemoryKind = "photo" | "video";

export interface MemoryItem {
  id: string;
  trip_id: string;
  kind: MemoryKind;
  blob: Blob;
  mime: string;
  name: string;
  /** when the photo or video was taken (file time), ISO */
  taken_at: string;
  day_number: number;
  created_at: string;
}

export type ReelStyle = "cinematic" | "fun" | "peaceful" | "classic";
export type ReelMusic = "upbeat" | "romantic" | "adventure" | "chill";

export interface ReelRecord {
  id: string;
  trip_id: string;
  /** null = full trip */
  day_number: number | null;
  title: string;
  style: ReelStyle;
  music: ReelMusic;
  memory_ids: string[];
  /** exported WebM, cached after the first export so re-downloading is instant */
  video_blob?: Blob;
  created_at: string;
}

// ---------------------------------------------------------------- expense splitter (prototype extension)
export type ExpenseCategory = "food" | "transport" | "shopping" | "activities" | "stay" | "tips" | "other";

export interface Expense {
  id: string;
  trip_id: string;
  description: string;
  amount_paise: number;
  category: ExpenseCategory;
  /** member id of whoever paid */
  paid_by: string;
  /** trip day the expense belongs to (so it stays right if the demo clock moves the trip dates) */
  day_number: number;
  split_type: "equal" | "exact" | "percent" | "shares";
  /** paise each member owes for this expense, summing to amount_paise */
  owed: Record<string, number>;
  created_at: string;
}

/** Friends added for the trip. The travellers themselves come from the booking and are not stored here. */
export interface SplitMember {
  id: string;
  trip_id: string;
  name: string;
  created_at: string;
}

export interface Settlement {
  id: string;
  trip_id: string;
  from: string;
  to: string;
  amount_paise: number;
  created_at: string;
}

export type TripType = "couple" | "solo" | "family" | "friends";

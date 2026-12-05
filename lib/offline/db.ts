/**
 * IndexedDB (Dexie) schema. Matches TECHNICAL_ARCHITECTURE.md section 6.2, plus the tables
 * the prototype needs to be fully functional offline (users, editRequests, reviews, referrals, kv).
 */
import Dexie, { type Table } from "dexie";
import { DB_NAME } from "@/lib/config";
import type {
  Case,
  CaseEvent,
  DayCard,
  EditRequest,
  EmergencyContact,
  EveningBrief,
  Expense,
  Feedback,
  Inclusion,
  MemoryItem,
  Message,
  ReadinessItem,
  ReelRecord,
  Referral,
  Review,
  Settlement,
  SplitMember,
  SyncQueueItem,
  TravellerRequest,
  Trip,
  User,
  Voucher,
  VoucherFile,
} from "@/lib/types";

export interface KvRow {
  key: string;
  value: unknown;
}

export class HolidayTribeDB extends Dexie {
  users!: Table<User, string>;
  trips!: Table<Trip, string>;
  inclusions!: Table<Inclusion, string>;
  dayCards!: Table<DayCard, string>;
  vouchers!: Table<Voucher, string>;
  voucherFiles!: Table<VoucherFile, string>; // binary blobs for offline vouchers
  readinessItems!: Table<ReadinessItem, string>;
  cases!: Table<Case, string>;
  caseEvents!: Table<CaseEvent, string>;
  messages!: Table<Message, string>;
  feedback!: Table<Feedback, string>;
  reviews!: Table<Review, string>;
  referrals!: Table<Referral, string>;
  eveningBriefs!: Table<EveningBrief, string>;
  emergencyContacts!: Table<EmergencyContact, string>;
  editRequests!: Table<EditRequest, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  memories!: Table<MemoryItem, string>; // photos and videos the traveller captured (blobs, so they work offline)
  reels!: Table<ReelRecord, string>;
  requests!: Table<TravellerRequest, string>; // add-on and surprise requests, saved on this device
  expenses!: Table<Expense, string>; // expense splitter
  splitMembers!: Table<SplitMember, string>;
  settlements!: Table<Settlement, string>;
  kv!: Table<KvRow, string>;

  constructor() {
    super(DB_NAME);
    this.version(1).stores({
      users: "id, role",
      trips: "id, booking_id, status, start_date",
      inclusions: "id, trip_id, day_number, category",
      dayCards: "id, trip_id, day_number, date",
      vouchers: "id, trip_id, day_number, status",
      voucherFiles: "voucher_id",
      readinessItems: "id, trip_id, category",
      cases: "id, trip_id, severity, status, created_at",
      caseEvents: "id, case_id, created_at",
      messages: "id, trip_id, case_id, created_at, synced",
      feedback: "id, trip_id, day_number, synced, item_id",
      reviews: "id, trip_id",
      referrals: "id, trip_id",
      eveningBriefs: "id, trip_id, day_number",
      emergencyContacts: "id, trip_id",
      editRequests: "id, trip_id, status, created_at",
      syncQueue: "id, status, created_at",
      kv: "key",
    });
    // v2: memories, reels, requests (additive, existing data is kept)
    this.version(2).stores({
      memories: "id, trip_id, day_number, taken_at, kind",
      reels: "id, trip_id, created_at",
      requests: "id, trip_id, type, ref, created_at",
    });
    // v3: expense splitter (additive)
    this.version(3).stores({
      expenses: "id, trip_id, day_number, paid_by, created_at",
      splitMembers: "id, trip_id",
      settlements: "id, trip_id, created_at",
    });
    // v4: splitMembers needs a created_at index (the group list is read in the order people were added)
    this.version(4).stores({
      splitMembers: "id, trip_id, created_at",
    });
  }
}

let _db: HolidayTribeDB | null = null;

/** Lazily created so importing this module during SSR never touches IndexedDB. */
export function getDb(): HolidayTribeDB {
  if (typeof window === "undefined") {
    throw new Error("IndexedDB is only available in the browser");
  }
  if (!_db) _db = new HolidayTribeDB();
  return _db;
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const row = await getDb().kv.get(key);
  return row?.value as T | undefined;
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  await getDb().kv.put({ key, value });
}

export async function resetDb(): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
  });
}

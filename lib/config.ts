/**
 * App-wide configuration. Everything here is a public, non-secret default so the
 * prototype runs with `npm run dev` and zero external keys.
 */

export const APP_NAME = "Holiday Tribe Companion";

/** Demo OTP accepted by the mock login. Real Supabase auth is used only when env vars are set. */
export const DEMO_OTP = "123456";

export const DEMO_CONTACT = {
  email: "riya.sharma@example.com",
  phone: "+91 98765 43210",
};

/** All numbers below are fictional placeholders for the prototype. */
export const SUPPORT = {
  phone24x7: process.env.NEXT_PUBLIC_SUPPORT_PHONE ?? "+91 80 4000 0247",
  sosSmsNumber: process.env.NEXT_PUBLIC_SOS_SMS_NUMBER ?? "56767",
  sosKeyword: "SOS",
};

/** Dexie database name; bump DB_VERSION in lib/offline/db.ts for schema migrations. */
export const DB_NAME = "HolidayTribeDB";

/** Booking edit rules (PRD section 5b). */
export const PRICE_HOLD_MINUTES = 15;

/** Time the simulated ops team takes to apply an accepted change. */
export const EDIT_APPLY_DELAY_S = 6;

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const SUPABASE_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

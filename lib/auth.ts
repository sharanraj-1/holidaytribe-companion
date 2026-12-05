import { DEMO_OTP } from "@/lib/config";
import { IDS } from "@/lib/mock/tripData";
import type { SessionUser } from "@/lib/state/stores";

/**
 * Mock authentication. The architecture calls for Supabase Auth (magic link / phone OTP);
 * this prototype runs with zero external services, so any email or phone is accepted and the
 * one-time code is the fixed DEMO_OTP. Swap these two functions for
 * `supabase.auth.signInWithOtp` / `verifyOtp` (lib/supabase/client.ts) when a project exists.
 */
export function validateContact(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const value = raw.trim();
  if (!value) return { ok: false, error: "Enter your email or mobile number." };
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  const digits = value.replace(/[^\d]/g, "");
  const isPhone = /^\+?[\d\s-]+$/.test(value) && digits.length >= 10 && digits.length <= 13;
  if (!isEmail && !isPhone) return { ok: false, error: "That does not look like an email or a mobile number." };
  return { ok: true, value };
}

export async function requestOtp(contact: string): Promise<void> {
  await new Promise((r) => setTimeout(r, 500));
  void contact; // mock: nothing is sent
}

export async function verifyOtp(contact: string, code: string): Promise<SessionUser> {
  await new Promise((r) => setTimeout(r, 500));
  if (code.trim() !== DEMO_OTP) throw new Error("That code is not right. In this demo it is 123456.");
  return { id: IDS.riya, name: "Riya Sharma", contact, mode: "demo" };
}

/**
 * Supabase client factory.
 *
 * The prototype runs with ZERO external services: when NEXT_PUBLIC_SUPABASE_URL and
 * NEXT_PUBLIC_SUPABASE_ANON_KEY are not set, `getDataClient()` returns an in-bundle mock
 * that implements the small subset of the query builder the app uses
 * (from().select().eq().order().single()). Set the env vars to point the same repository
 * code at a real Supabase project once the schema in TECHNICAL_ARCHITECTURE.md is migrated.
 *
 * NOTE: the real-client branch has not been exercised against a live project in this prototype.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_CONFIGURED, SUPABASE_URL } from "@/lib/config";
import { createMockClient, type DataClient } from "./mockClient";

let realClient: SupabaseClient | null = null;
let mockClient: DataClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_CONFIGURED) return null;
  if (!realClient) {
    realClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return realClient;
}

export function getDataClient(): DataClient {
  const real = getSupabase();
  if (real) return real as unknown as DataClient;
  if (!mockClient) mockClient = createMockClient();
  return mockClient;
}

export const usingMockBackend = !SUPABASE_CONFIGURED;

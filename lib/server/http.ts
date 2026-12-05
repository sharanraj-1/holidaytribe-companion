import { NextResponse } from "next/server";
import type { ZodSchema } from "zod";

export interface ApiErrorBody {
  error: { code: string; message: string; issues?: unknown };
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function jsonError(status: number, code: string, message: string, issues?: unknown): NextResponse {
  const body: ApiErrorBody = { error: { code, message, issues } };
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function parseBody<T>(
  req: Request,
  schema: ZodSchema<T>,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, response: jsonError(400, "invalid_json", "Request body must be valid JSON") };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: jsonError(422, "validation_failed", "Request did not match the API contract", parsed.error.flatten()),
    };
  }
  return { ok: true, data: parsed.data };
}

/** The backend is a mock, so a little latency makes loading states honest. Set MOCK_LATENCY=off to disable. */
export async function simulateLatency(ms: number): Promise<void> {
  if (process.env.MOCK_LATENCY === "off") return;
  await new Promise((r) => setTimeout(r, ms));
}

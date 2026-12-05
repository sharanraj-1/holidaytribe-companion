import { shareCreateRequestSchema } from "@/lib/api/contracts";
import { jsonOk, parseBody } from "@/lib/server/http";
import { signToken } from "@/lib/server/sign";

export const dynamic = "force-dynamic";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * POST /api/share
 * Creates a read-only family link token (7 days). No login is needed to open it.
 */
export async function POST(req: Request) {
  const parsed = await parseBody(req, shareCreateRequestSchema);
  if (!parsed.ok) return parsed.response;
  const expires = Date.now() + SEVEN_DAYS_MS;
  const token = signToken({ tid: parsed.data.trip_id, start: parsed.data.start_date, scope: "family_viewer", exp: expires });
  return jsonOk({ token, expires_at: new Date(expires).toISOString() }, 201);
}

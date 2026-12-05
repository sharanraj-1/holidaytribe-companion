import { caseCreateRequestSchema } from "@/lib/api/contracts";
import { createCase } from "@/lib/server/handlers";
import { jsonOk, parseBody, simulateLatency } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * POST /api/cases
 * Opens a support case (SOS, written report, thumbs-down recovery). Idempotent on client_id.
 * The SLA clock starts at `server_received_at` in the response.
 */
export async function POST(req: Request) {
  const parsed = await parseBody(req, caseCreateRequestSchema);
  if (!parsed.ok) return parsed.response;
  await simulateLatency(250);
  return jsonOk(createCase(parsed.data), 201);
}

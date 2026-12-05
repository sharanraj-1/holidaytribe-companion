import { avniRespond } from "@/lib/avni/respond";
import { avniChatRequestSchema, type AvniChatResponse } from "@/lib/api/contracts";
import { jsonOk, parseBody, simulateLatency } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * POST /api/avni/chat
 * Mock Avni: severity triage plus a pre-written, trip-aware reply chosen by keyword matching.
 * No external AI service and no API key. Same contract the real Edge Function would expose.
 */
export async function POST(req: Request) {
  const parsed = await parseBody(req, avniChatRequestSchema);
  if (!parsed.ok) return parsed.response;
  const { message, context, local_hour } = parsed.data;

  await simulateLatency(650);
  const reply: AvniChatResponse = avniRespond(message, context, { localHour: local_hour });
  return jsonOk(reply);
}

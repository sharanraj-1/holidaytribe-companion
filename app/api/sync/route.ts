import { syncRequestSchema, type SyncResponse } from "@/lib/api/contracts";
import { processSyncItem } from "@/lib/server/handlers";
import { jsonOk, parseBody, simulateLatency } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * POST /api/sync
 * Applies the offline mutation queue in order. Per-item failures are reported individually so
 * one bad item never blocks the rest.
 */
export async function POST(req: Request) {
  const parsed = await parseBody(req, syncRequestSchema);
  if (!parsed.ok) return parsed.response;

  await simulateLatency(300);
  const ordered = [...parsed.data.items].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const results = ordered.map((item) => processSyncItem(item));
  const failed = results.filter((r) => r.status === "failed").length;
  const body: SyncResponse = { processed: results.length - failed, failed, results };
  return jsonOk(body);
}

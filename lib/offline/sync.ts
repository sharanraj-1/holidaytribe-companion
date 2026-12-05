import { getDb } from "@/lib/offline/db";
import { api, ApiError, OfflineError } from "@/lib/api/client";
import type { SyncItemResult, SyncResponse } from "@/lib/api/contracts";
import { applyCaseResult, addMessage } from "@/lib/data/caseStore";
import { isOnlineNow } from "@/lib/state/stores";
import type { Case, SimMode, SyncEntity, SyncQueueItem } from "@/lib/types";
import { nowIso, uuid } from "@/lib/utils";

/**
 * Sync queue processor (TECHNICAL_ARCHITECTURE.md section 6.5).
 * Writes go to IndexedDB first, then the queue. When online the queue is flushed to /api/sync.
 * Conflict rules (6.6): feedback and Promise Lock are client-wins, messages are append-only,
 * cases are server-wins (the server result overwrites SLA fields and owner).
 */
export interface SyncSummary {
  processed: number;
  failed: number;
  skipped?: boolean;
  error?: string;
}

export async function enqueue(input: {
  entity_type: SyncEntity;
  entity_id: string;
  trip_id: string;
  user_id: string;
  payload: Record<string, unknown>;
}): Promise<SyncQueueItem> {
  const item: SyncQueueItem = {
    id: uuid(),
    user_id: input.user_id,
    trip_id: input.trip_id,
    entity_type: input.entity_type,
    entity_id: input.entity_id,
    payload: input.payload,
    status: "pending",
    retry_count: 0,
    created_at: nowIso(),
  };
  await getDb().syncQueue.put(item);
  return item;
}

let inflight: Promise<SyncSummary> | null = null;

export function processSyncQueue(): Promise<SyncSummary> {
  if (inflight) return inflight;
  inflight = run().finally(() => {
    inflight = null;
  });
  return inflight;
}

async function run(): Promise<SyncSummary> {
  if (!isOnlineNow()) return { processed: 0, failed: 0, skipped: true };
  const db = getDb();

  const pending = (await db.syncQueue.where("status").anyOf("pending", "failed").toArray())
    .filter((i) => i.retry_count < 3)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (pending.length === 0) return { processed: 0, failed: 0 };

  await Promise.all(pending.map((i) => db.syncQueue.update(i.id, { status: "syncing" })));

  let response: SyncResponse;
  try {
    response = await api.post<SyncResponse>("/api/sync", {
      items: pending.map((i) => ({
        client_id: i.id,
        entity_type: i.entity_type,
        entity_id: i.entity_id,
        trip_id: i.trip_id,
        user_id: i.user_id,
        payload: i.payload,
        created_at: i.created_at,
      })),
    });
  } catch (err) {
    if (err instanceof OfflineError) {
      // Network dropped again: keep everything queued, do not burn retries
      await Promise.all(pending.map((i) => db.syncQueue.update(i.id, { status: "pending" })));
      return { processed: 0, failed: 0, skipped: true, error: err.message };
    }
    const message = err instanceof ApiError ? err.message : "Sync failed";
    await Promise.all(
      pending.map((i) => db.syncQueue.update(i.id, { status: "failed", retry_count: i.retry_count + 1, error_message: message })),
    );
    return { processed: 0, failed: pending.length, error: message };
  }

  let processed = 0;
  let failed = 0;
  for (const result of response.results) {
    const item = pending.find((p) => p.id === result.client_id);
    if (!item) continue;
    if (result.status === "synced") {
      try {
        await applySyncResult(item, result);
        await db.syncQueue.update(item.id, { status: "synced", synced_at: nowIso(), error_message: undefined });
        processed += 1;
      } catch (err) {
        failed += 1;
        await db.syncQueue.update(item.id, {
          status: "failed",
          retry_count: item.retry_count + 1,
          error_message: err instanceof Error ? err.message : "Could not apply server result",
        });
      }
    } else {
      failed += 1;
      await db.syncQueue.update(item.id, {
        status: "failed",
        retry_count: item.retry_count + 1,
        error_message: result.error ?? "Server rejected the item",
      });
    }
  }
  return { processed, failed };
}

function caseFallback(item: SyncQueueItem) {
  const p = item.payload;
  return {
    trip_id: item.trip_id,
    reporter_id: item.user_id,
    severity: (p.severity as Case["severity"]) ?? 3,
    title: (p.title as string) ?? "Support request",
    description: p.description as string | undefined,
    source: (p.source as Case["source"]) ?? "chat",
    channel: (p.channel as Case["channel"]) ?? "app",
    location: p.location as { lat: number; lng: number } | undefined,
    sim_mode: (p.sim_mode as SimMode) ?? "normal",
    created_at: item.created_at,
  };
}

async function applySyncResult(item: SyncQueueItem, result: SyncItemResult): Promise<void> {
  const db = getDb();

  switch (item.entity_type) {
    case "case": {
      if (result.case) await applyCaseResult(result.case, caseFallback(item));
      return;
    }

    case "message": {
      await db.messages.update(item.entity_id, { synced: true });
      const avni = result.avni;
      if (!avni) return;
      const answeredLocally = Boolean(item.payload.answered_locally);
      let caseId: string | undefined;
      if (result.case) {
        caseId = result.case.case_id;
        await applyCaseResult(result.case, {
          trip_id: item.trip_id,
          reporter_id: item.user_id,
          severity: result.case.severity,
          title: avni.suggested_case?.title ?? "Support request",
          description: item.payload.content as string,
          source: "chat",
          sim_mode: (item.payload.sim_mode as SimMode) ?? "normal",
          created_at: item.created_at,
        });
        await db.messages.update(item.entity_id, { case_id: caseId });
      }
      // Avoid a duplicate answer when the offline trip pack already answered a Sev-3 question
      if (answeredLocally && !result.case) return;
      await addMessage({
        trip_id: item.trip_id,
        case_id: caseId,
        sender_type: "avni",
        content: `Back online. ${avni.reply}`,
        synced: true,
        metadata: {
          severity: avni.severity,
          tools_used: avni.tools_used,
          source: avni.source,
          quick_replies: avni.quick_replies,
          escalation: result.case ? { severity: avni.severity, case_id: caseId } : undefined,
        },
      });
      return;
    }

    case "feedback": {
      const caseId = result.case?.case_id;
      await db.feedback.update(item.entity_id, { synced: true, ...(caseId ? { triggered_case_id: caseId } : {}) });
      if (result.case) {
        const fb = await db.feedback.get(item.entity_id);
        await applyCaseResult(result.case, {
          trip_id: item.trip_id,
          reporter_id: item.user_id,
          severity: 2,
          title: `Thumbs-down: ${fb?.item_title ?? "a service"}`,
          description: fb?.comment,
          source: "feedback",
          sim_mode: "normal",
          created_at: item.created_at,
        });
      }
      return;
    }

    case "promise_confirm": {
      if (result.case) {
        await applyCaseResult(result.case, {
          trip_id: item.trip_id,
          reporter_id: item.user_id,
          severity: 3,
          title: "Promise Lock: something is missing",
          description: item.payload.note as string | undefined,
          source: "promise",
          sim_mode: "normal",
          created_at: item.created_at,
        });
      }
      return;
    }

    case "review": {
      await db.reviews.update(item.entity_id, { synced: true });
      return;
    }
  }
}

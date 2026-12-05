import type { ZodType } from "zod";
import { isOnlineNow } from "@/lib/state/stores";

/** Raised when there is no usable connection. Callers decide whether to queue or block. */
export class OfflineError extends Error {
  constructor(message = "You are offline") {
    super(message);
    this.name = "OfflineError";
  }
}

/** Raised for non-2xx responses from the backend. */
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT";
  body?: unknown;
  timeoutMs?: number;
  /** Validate the response against a contract schema (catches API drift). */
  schema?: ZodType;
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  if (!isOnlineNow()) throw new OfflineError();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 10_000);

  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
      headers: opts.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw new OfflineError("The server took too long to respond");
    throw new OfflineError("Could not reach the server");
  } finally {
    clearTimeout(timer);
  }

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // non-JSON body handled below
  }

  if (!res.ok) {
    const err = (json as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(res.status, err?.code ?? "http_error", err?.message ?? `Request failed (${res.status})`);
  }

  if (opts.schema) {
    const parsed = opts.schema.safeParse(json);
    if (!parsed.success) {
      throw new ApiError(502, "contract_mismatch", "The server returned an unexpected response");
    }
    return parsed.data as T;
  }
  return json as T;
}

export const api = {
  post: <T>(path: string, body: unknown, schema?: ZodType) => apiRequest<T>(path, { method: "POST", body, schema }),
  put: <T>(path: string, body: unknown, schema?: ZodType) => apiRequest<T>(path, { method: "PUT", body, schema }),
  get: <T>(path: string, schema?: ZodType) => apiRequest<T>(path, { method: "GET", schema }),
};

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * HMAC-signed tokens for price quotes and family share links.
 *
 * The prototype backend is stateless (Next.js route handlers), so a quote is bound to its
 * price, hold expiry and request id with a signature instead of a database row: the confirm
 * endpoint can reject tampered or expired quotes without storing anything.
 *
 * Set QUOTE_SIGNING_SECRET in the environment for any shared deployment. The fallback below is
 * a public, non-secret demo default so `npm run dev` needs zero configuration.
 */
const DEMO_FALLBACK = "holiday-tribe-prototype-demo-signing-key-not-a-secret";

function secret(): string {
  return process.env.QUOTE_SIGNING_SECRET || DEMO_FALLBACK;
}

function b64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

export function signToken(payload: Record<string, unknown>): string {
  const body = b64url(Buffer.from(JSON.stringify(payload), "utf8"));
  const sig = b64url(createHmac("sha256", secret()).update(body).digest());
  return `${body}.${sig}`;
}

export function verifyToken<T extends Record<string, unknown>>(token: string): T | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest();
  const given = fromB64url(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    return JSON.parse(fromB64url(body).toString("utf8")) as T;
  } catch {
    return null;
  }
}

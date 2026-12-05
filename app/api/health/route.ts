export const dynamic = "force-dynamic";

/** Reachability probe used by the client to tell "wifi but no data" from "online". */
export async function GET() {
  return Response.json({ ok: true, at: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
}

export async function HEAD() {
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}

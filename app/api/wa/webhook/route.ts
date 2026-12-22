import { getPayloadClient } from "@/lib/cms/queries";
import { hookSigned, readHook } from "@/lib/waAuto/core";
import { waEvents } from "@/lib/waAuto/server";

/**
 * Meta calls this address (WhatsApp → Configuration → Webhook) with delivery updates, RSVP button taps and STOP replies.
 * GET is Meta checking that the address is ours; POST is signed with the app's secret, and anything unsigned is refused.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, want = process.env.WA_VERIFY_TOKEN;
  if (want && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === want) return new Response(q.get("hub.challenge") ?? "", { headers: { "content-type": "text/plain" } });
  return new Response("Not allowed", { status: 403 });
}

export async function POST(req: Request) {
  const appSecret = process.env.WA_APP_SECRET;
  if (!appSecret) return new Response("Not set up", { status: 503 });
  const raw = await req.text();
  if (raw.length > 1_000_000 || !hookSigned(appSecret, raw, req.headers.get("x-hub-signature-256"))) return new Response("Bad signature", { status: 401 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return new Response("Bad request", { status: 400 }); }
  const events = readHook(process.env.PAYLOAD_SECRET || "dev-secret-change-me", body, process.env.WA_PHONE_ID);
  if (events.length) await waEvents(await getPayloadClient(), events);
  // Always 200 for a signed call, or Meta keeps sending it again.
  return Response.json({ ok: true });
}

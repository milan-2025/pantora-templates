import { NextResponse } from "next/server";
import { getPayloadClient } from "@/lib/cms/queries";
import { GuestAppError, askToJoin, cameraFinish, cameraStart, feed, openAsGuest, postChat, saveBingo } from "@/lib/guestApp/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

const json = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "cache-control": "no-store" } });

/**
 * The guest app's actions. POST { key, op, … }:
 * feed (news, chat, gallery, shots used, bingo leaders), chat { room, text, as }, bingo { fn, marks, as },
 * camStart { fn, files } / camFinish { ids, ticket } (the disposable camera), join { name, side, phone, note } (no key).
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ip = clientIp(req);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return json({ error: "Invalid request" }, 400);
  const op = String(b.op ?? "");
  const limit = op === "feed" ? 240 : op === "join" ? 5 : 40;
  if (!rateLimit(`guestapp-${op === "feed" ? "feed" : op === "join" ? "join" : "act"}:${ip}`, limit, op === "join" ? 3_600_000 : 60_000)) return json({ error: "Too many tries. Please wait a moment." }, 429);
  try {
    const payload = await getPayloadClient();
    if (op === "join") return json(await askToJoin(payload, slug, b));
    const ctx = await openAsGuest(payload, slug, b.key);
    switch (op) {
      case "feed":
        return json(await feed(payload, ctx));
      case "chat":
        return json(await postChat(payload, ctx, b));
      case "bingo":
        return json(await saveBingo(payload, ctx, b));
      case "camStart":
        return json(await cameraStart(payload, ctx, b));
      case "camFinish":
        return json(await cameraFinish(payload, ctx, b));
      default:
        return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    if (e instanceof GuestAppError) return json({ error: e.message }, e.status);
    console.error("[guestapp]", e);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}

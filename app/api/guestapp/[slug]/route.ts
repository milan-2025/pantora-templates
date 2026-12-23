import { NextResponse } from "next/server";
import { getPayloadClient } from "@/lib/cms/queries";
import {
  GuestAppError, answerQuiz, askToJoin, bid, bless, cameraFinish, cameraStart, collectStamp, dropId, feed, openAsGuest, openScreen, postChat, react, saveBingo, screenFeed, sendId, song, swapSquare, vote,
} from "@/lib/guestApp/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

const json = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "cache-control": "no-store" } });

/**
 * The guest app's actions. POST { key, op, … }:
 * feed (news, chat, gallery, shots used, scores, games), chat { room, text, as, re }, bingo { fn, marks, as },
 * swap { fn, cell } (a new bingo square, once per few minutes), vote { poll, c | g }, quiz { i, c }, react { id, e },
 * song { text } or { id } (upvote), stamp { s } (scavenger hunt QR), bless { text, as }, bid { amt, side },
 * idAdd { name, type, image, consent } / idDrop { id } (a photo ID for the hotel),
 * camStart { fn, files } / camFinish { ids, ticket } (the disposable camera), join { name, side, phone, note } (no key),
 * screen (the venue screen's feed; its key is the screen link's).
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ip = clientIp(req);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return json({ error: "Invalid request" }, 400);
  const op = String(b.op ?? "");
  const read = op === "feed" || op === "screen";
  const limit = read ? 240 : op === "join" ? 5 : 60;
  if (!rateLimit(`guestapp-${read ? "feed" : op === "join" ? "join" : "act"}:${ip}`, limit, op === "join" ? 3_600_000 : 60_000)) return json({ error: "Too many tries. Please wait a moment." }, 429);
  try {
    const payload = await getPayloadClient();
    if (op === "join") return json(await askToJoin(payload, slug, b));
    if (op === "screen") {
      const scr = await openScreen(payload, slug, b.key);
      if (!scr) return json({ error: "This screen link doesn't work. Copy it again from the planner." }, 403);
      return json(await screenFeed(payload, scr));
    }
    const ctx = await openAsGuest(payload, slug, b.key);
    switch (op) {
      case "feed":
        return json(await feed(payload, ctx));
      case "chat":
        return json(await postChat(payload, ctx, b));
      case "bingo":
        return json(await saveBingo(payload, ctx, b));
      case "swap":
        return json(await swapSquare(payload, ctx, b));
      case "vote":
        return json(await vote(payload, ctx, b));
      case "quiz":
        return json(await answerQuiz(payload, ctx, b));
      case "react":
        return json(await react(payload, ctx, b));
      case "song":
        return json(await song(payload, ctx, b));
      case "stamp":
        return json(await collectStamp(payload, ctx, b));
      case "bless":
        return json(await bless(payload, ctx, b));
      case "bid":
        return json(await bid(payload, ctx, b));
      case "idAdd":
        return json(await sendId(payload, ctx, b));
      case "idDrop":
        return json(await dropId(payload, ctx, b));
      case "camStart":
        return json(await cameraStart(payload, ctx, b));
      case "camFinish":
        return json(await cameraFinish(payload, ctx, b));
      default:
        return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    if (e instanceof GuestAppError) return json({ error: e.message, ...e.extra }, e.status);
    console.error("[guestapp]", e);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}

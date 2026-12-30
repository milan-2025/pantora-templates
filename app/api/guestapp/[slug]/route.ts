import { NextResponse } from "next/server";
import { getPayloadClient } from "@/lib/cms/queries";
import {
  GuestAppError, answerQuiz, askToJoin, bid, bless, cameraFinish, cameraStart, collectStamp, dropId, feed, inTurn, openAsGuest, openScreen, postChat, react, saveBingo, screenFeed, sendId, song, swapSquare, vote,
} from "@/lib/guestApp/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

const json = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "cache-control": "no-store" } });

/** [per family link, per address, in this many ms]. A family may have many phones on one link. */
const LIMITS = { feed: [400, 6000, 60_000], act: [150, 2000, 60_000], join: [30, 120, 3_600_000] } as const;

/**
 * The guest app's actions. POST { key, op, … }:
 * feed (news, chat, gallery, shots used, scores, games), chat { room, text, as, re }, bingo { fn, cell, on, as },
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
  // Guests at a venue share its Wi-Fi (and mobile networks share addresses too), so one address is hundreds of phones:
  // the tight limit is per family link, and the one per address only stops floods.
  const kind = op === "join" ? "join" : read ? "feed" : "act", [perLink, perIp, ms] = LIMITS[kind];
  const link = kind === "join" ? ip : String(b.key ?? "").slice(0, 140);
  if (!rateLimit(`guestapp-${kind}-ip:${ip}`, perIp, ms) || !rateLimit(`guestapp-${kind}:${slug}:${link}`, perLink, ms)) return json({ error: "Too many tries. Please wait a moment." }, 429);
  try {
    const payload = await getPayloadClient();
    if (op === "join") return json(await askToJoin(payload, slug, b));
    if (op === "screen") {
      const scr = await openScreen(payload, slug, b.key);
      if (!scr) return json({ error: "This screen link doesn't work. Copy it again from the planner." }, 403);
      return json(await screenFeed(payload, scr));
    }
    const ctx = await openAsGuest(payload, slug, b.key);
    const turn = <T>(fn: () => Promise<T>) => inTurn(`${ctx.app.id}:${ctx.who}`, fn);
    switch (op) {
      case "feed":
        return json(await feed(payload, ctx));
      case "chat":
        return json(await postChat(payload, ctx, b));
      case "bingo":
        return json(await turn(() => saveBingo(payload, ctx, b)));
      case "swap":
        return json(await turn(() => swapSquare(payload, ctx, b)));
      case "vote":
        return json(await turn(() => vote(payload, ctx, b)));
      case "quiz":
        return json(await turn(() => answerQuiz(payload, ctx, b)));
      case "react":
        return json(await turn(() => react(payload, ctx, b)));
      case "song":
        return json(await turn(() => song(payload, ctx, b)));
      case "stamp":
        return json(await turn(() => collectStamp(payload, ctx, b)));
      case "bless":
        return json(await turn(() => bless(payload, ctx, b)));
      case "bid":
        return json(await turn(() => bid(payload, ctx, b)));
      case "idAdd":
        return json(await sendId(payload, ctx, b));
      case "idDrop":
        return json(await dropId(payload, ctx, b));
      case "camStart":
        return json(await turn(() => cameraStart(payload, ctx, b)));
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

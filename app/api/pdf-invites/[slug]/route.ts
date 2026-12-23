import { NextResponse } from "next/server";
import { getPayloadClient } from "@/lib/cms/queries";
import { authorize, cleanState, coupleNames, editSession, hasUnsavedChanges, isLive, lockFree, type Guest, type InviteState } from "@/lib/invites";
import { markSentInPlanner } from "@/lib/invitePlanner";
import { mergeEdit, type PdfEdit } from "@/lib/pdfInvite/edit";
import { guestsOf } from "@/lib/pdfInvite/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

type Ctx = { params: Promise<{ slug: string }> };
const LIMIT = 200_000;

/**
 * The PDF invite maker saves here (needs the invite's private edit token, or the planner's pass). It sends only
 * names, date, events and PDF settings, so the guest list and the invite website's design are never touched.
 * publish: true also makes them the version guests get.
 */
export async function PUT(req: Request, { params }: Ctx) {
  if (!rateLimit(`invite-save:${clientIp(req)}`, 120, 60_000)) return NextResponse.json({ error: "Too many saves" }, { status: 429 });
  const { slug } = await params;
  const payload = await getPayloadClient();
  const invite = await authorize(req, payload, slug);
  if (!invite) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (!lockFree(invite, editSession(req))) return NextResponse.json({ error: "locked" }, { status: 409 });
  const text = await req.text();
  if (text.length > LIMIT) return NextResponse.json({ error: "Too much text" }, { status: 413 });
  let body: { edit?: PdfEdit; publish?: boolean } | null = null;
  try { body = JSON.parse(text); } catch { /* answered below */ }
  if (!body?.edit || typeof body.edit !== "object") return NextResponse.json({ error: "Invalid invite" }, { status: 400 });

  const linked = Boolean(invite.planner);
  const state = cleanState(mergeEdit((invite.state ?? {}) as InviteState, body.edit, linked));
  if (!state) return NextResponse.json({ error: "Invalid invite" }, { status: 400 });
  const data: Record<string, unknown> = { state, names: coupleNames(state) };
  if (body.publish) {
    // Only what the maker edits goes live; unsaved design changes on the invite website stay a draft.
    const was = (invite.published ?? null) as InviteState | null;
    data.published = was ? { ...was, b: state.b, g: state.g, date: state.date, ev: state.ev, pdf: state.pdf } : state;
    data.publishedAt = new Date().toISOString();
  }
  const doc = await payload.update({ collection: "invites", id: invite.id, data, overrideAccess: true });
  return NextResponse.json({ ok: true, live: isLive(doc), plan: doc.plan ?? null, unsaved: hasUnsavedChanges(doc), ...(linked ? { ev: state.ev, b: state.b, g: state.g } : {}) });
}

/** Marks families as sent (or not): { sent: ["<guest link name>", …], on: true }. */
export async function POST(req: Request, { params }: Ctx) {
  if (!rateLimit(`invite-op:${clientIp(req)}`, 120, 60_000)) return NextResponse.json({ error: "Slow down" }, { status: 429 });
  const { slug } = await params;
  const payload = await getPayloadClient();
  const invite = await authorize(req, payload, slug);
  if (!invite) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { sent?: unknown; on?: unknown; add?: unknown } | null;
  const state = (invite.state ?? {}) as InviteState;

  // Without a planner the guest list is kept here; with one, families are added in the planner.
  if (body?.add) {
    if (invite.planner) return NextResponse.json({ error: "Add guests in your wedding planner" }, { status: 400 });
    const a = body.add as { n?: unknown; p?: unknown; en?: unknown };
    const n = String(a.n ?? "").trim().slice(0, 80);
    if (!n) return NextResponse.json({ error: "Please enter a name" }, { status: 400 });
    const g = { n, p: String(a.p ?? "").replace(/[^\d+]/g, "").slice(0, 20), g: "", ...(Array.isArray(a.en) ? { e: ["-"], en: a.en.map((x) => String(x).trim().toLowerCase().slice(0, 80)).slice(0, 30) } : {}) };
    const gu = [...((Array.isArray(state.gu) ? state.gu : []) as Guest[]), g];
    if (gu.length > 600) return NextResponse.json({ error: "The guest list is full (600 families)" }, { status: 400 });
    const next = cleanState({ ...state, gu });
    if (!next) return NextResponse.json({ error: "Invalid guest" }, { status: 400 });
    await payload.update({ collection: "invites", id: invite.id, data: { state: next }, overrideAccess: true });
    return NextResponse.json({ ok: true, gu: next.gu });
  }

  const want = new Set((Array.isArray(body?.sent) ? body.sent : []).map(String).slice(0, 600));
  if (!want.size) return NextResponse.json({ error: "Nothing to mark" }, { status: 400 });
  const gu = guestsOf(state).map(({ guest, slug: s }) => {
    if (!want.has(s)) return guest;
    const { s: _was, ...rest } = guest;
    return body?.on === false ? rest : { ...rest, s: guest.s || Date.now() };
  });
  await payload.update({ collection: "invites", id: invite.id, data: { state: { ...state, gu } }, overrideAccess: true });
  const marked = guestsOf(state).filter(({ slug: s }) => want.has(s)).map(({ guest }) => guest);
  await markSentInPlanner(payload, invite, marked as Parameters<typeof markSentInPlanner>[2], body?.on !== false);
  return NextResponse.json({ ok: true });
}

import "server-only";
import type { Payload } from "payload";
import { PlannerError, effectiveStatus, type Op, type Row, type State } from "@/lib/planner/core";
import { savePlanner, siteUrl } from "@/lib/planner/server";
import { inviteLinks } from "@/lib/waAuto/links";
import { TEMPLATES, cleanWaConfig, fillTemplate, notReady, sendBody, sendingHours, targets, waKind, waOpen, type WaConfig, type WaEvent, type WaKind, type WaLang } from "./core";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload docs are read field by field
type Doc = Record<string, any>;
const S = "wa-sends" as const, X = "wa-optouts" as const;
const secret = () => process.env.PAYLOAD_SECRET || "dev-secret-change-me";
const idOf = (v: unknown) => String(v && typeof v === "object" ? (v as Doc).id : (v ?? ""));

export const waReady = () => Boolean(process.env.WA_TOKEN && process.env.WA_PHONE_ID && process.env.WA_APP_SECRET && process.env.WA_VERIFY_TOKEN);
export const waConfig = async (payload: Payload): Promise<WaConfig> => cleanWaConfig(await payload.findGlobal({ slug: "wa-settings" as never, depth: 0, overrideAccess: true }).catch(() => null));

/** The messages of an account, one call to Meta. The version can be raised without a code change. */
async function graph(path: string, body: unknown): Promise<Doc> {
  const res = await fetch(`https://graph.facebook.com/${process.env.WA_GRAPH_VERSION || "v25.0"}/${path}`, { method: "POST", headers: { authorization: `Bearer ${process.env.WA_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
  const j = (await res.json().catch(() => ({}))) as Doc;
  if (!res.ok) throw Object.assign(new Error(String(j.error?.error_data?.details || j.error?.message || `WhatsApp said ${res.status}`).slice(0, 200)), { code: Number(j.error?.code) || 0, http: res.status });
  return j;
}

/* ---------- credits ---------- */
/** Adds or takes credits. Takes them only if there are enough; two people pressing Send at once can't spend the same ones. */
async function moveCredits(payload: Payload, planner: string, by: number): Promise<boolean> {
  for (let i = 0; i < 6; i++) {
    const d = (await payload.findByID({ collection: "planners", id: planner, depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
    if (!d) return false;
    const have = Number(d.waCredits) || 0;
    if (have + by < 0) return false;
    const same = d.waCredits == null ? { waCredits: { exists: false } } : { waCredits: { equals: d.waCredits } };
    const r = await payload.update({ collection: "planners", where: { and: [{ id: { equals: planner } }, same] } as never, data: { waCredits: have + by } as never, depth: 0, overrideAccess: true });
    if (r.docs.length) return true;
  }
  return false;
}

/* ---------- the planner's page ---------- */
export async function waPage(payload: Payload, planner: Doc) {
  const cfg = await waConfig(payload), open = waOpen(cfg, planner.ownerEmail) && waReady();
  const preview = (Object.keys(TEMPLATES) as WaKind[]).map((k) => ({ k, label: TEMPLATES[k].label, hint: TEMPLATES[k].hint, en: fillTemplate(k, "en", TEMPLATES[k].sample), hi: fillTemplate(k, "hi", TEMPLATES[k].sample), buttons: TEMPLATES[k].buttons ?? null }));
  if (!open) return { open: false, asked: Boolean(planner.waInterestAt), preview };
  const st = (planner.state ?? {}) as Doc, links = await inviteLinks(payload, planner), stop = await optedOut(payload);
  const sends = (await payload.find({ collection: S, where: { planner: { equals: String(planner.id) } }, sort: "-createdAt", pagination: false, limit: 5000, depth: 0, overrideAccess: true })).docs as Doc[];
  const count = (f: (d: Doc) => boolean) => sends.filter(f).length;
  return {
    open: true, testing: cfg.mode === "test", credits: Number(planner.waCredits) || 0, packs: cfg.packs, preview, hours: sendingHours(),
    ready: preview.map(({ k }) => { const list = targets(st, k, { linkOf: links.of, text: "x" }).filter((t) => !stop.has(t.phone)); return { k, n: list.length, missing: k === "update" ? "" : notReady(st, k, { link: links.live }) }; }),
    totals: { waiting: count((d) => d.status === "queued" || d.status === "sending"), sent: count((d) => ["sent", "delivered", "read"].includes(d.status)), read: count((d) => d.status === "read"), failed: count((d) => d.status === "failed"), yes: count((d) => d.answer === "yes"), no: count((d) => d.answer === "no") },
    recent: sends.slice(0, 60).map((d) => ({ id: String(d.id), name: d.name, kind: TEMPLATES[d.kind as WaKind]?.label ?? d.kind, status: d.status, answer: d.answer ?? "", error: d.error ?? "", at: d.createdAt })),
  };
}
/** "Tell me when it's ready": counted in the admin, so you know how many couples want it. */
export async function waInterest(payload: Payload, planner: Doc) {
  if (!planner.waInterestAt) await payload.update({ collection: "planners", id: planner.id, data: { waInterestAt: new Date().toISOString() } as never, depth: 0, overrideAccess: true });
  return { ok: true };
}
const optedOut = async (payload: Payload) => new Set(((await payload.find({ collection: X, pagination: false, limit: 100_000, depth: 0, overrideAccess: true })).docs as Doc[]).map((d) => String(d.phone)));

/** Puts messages in the queue and takes their credits. They go out over the next minutes. */
export async function waSend(payload: Payload, planner: Doc, by: string, role: "owner" | "editor", b: Doc) {
  const cfg = await waConfig(payload);
  if (!waOpen(cfg, planner.ownerEmail) || !waReady()) throw new PlannerError("Automatic WhatsApp is coming soon.", 409);
  const status = effectiveStatus(planner);
  if (status !== "active" && status !== "trial") throw new PlannerError("Renew your plan to send messages", 402, { reason: status });
  const kind = waKind(b.kind), lang: WaLang = b.lang === "hi" ? "hi" : "en", text = String(b.text ?? "").trim().slice(0, 500);
  if (!kind) throw new PlannerError("Pick a message");
  if (b.known !== true) throw new PlannerError("Please confirm that you know these guests and they're happy to hear from you");
  const st = (planner.state ?? {}) as Doc, links = await inviteLinks(payload, planner), missing = notReady(st, kind, { link: links.live, text });
  if (missing) throw new PlannerError(missing);
  const stop = await optedOut(payload), planId = String(planner.id);
  // Never twice in a row: someone with the same message waiting, or sent in the last day, is left out.
  const recent = new Set(((await payload.find({ collection: S, where: { and: [{ planner: { equals: planId } }, { kind: { equals: kind } }, { status: { not_equals: "failed" } }, { createdAt: { greater_than: new Date(Date.now() - 864e5).toISOString() } }] }, pagination: false, limit: 20_000, depth: 0, overrideAccess: true })).docs as Doc[]).filter((d) => d.status !== "cancelled" && (kind !== "update" || d.params?.[2] === text)).map((d) => String(d.phone)));
  const only = Array.isArray(b.guests) ? new Set(b.guests.map(String)) : null;
  const list = targets(st, kind, { linkOf: links.of, text, side: typeof b.side === "string" ? b.side : "" }).filter((t) => !stop.has(t.phone) && !recent.has(t.phone) && (!only || t.guests.some((g) => only.has(g))));
  if (!list.length) throw new PlannerError("There's nobody to send this to right now", 409);
  if (!(await moveCredits(payload, planId, -list.length))) throw new PlannerError(`You need ${list.length} credits for this. Get more credits first.`, 402, { reason: "credits", need: list.length });
  let made = 0;
  try {
    for (const t of list) { await payload.create({ collection: S, data: { planner: planId, kind, lang, phone: t.phone, name: t.name, guests: t.guests, params: t.params, status: "queued", tries: 0 } as never, depth: 0, overrideAccess: true }); made++; }
  } finally {
    if (made < list.length) await moveCredits(payload, planId, list.length - made);
  }
  // The Guest List shows them as invited (or reminded), the same as when they are sent by hand.
  const ids = new Set(list.flatMap((t) => t.guests)), today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const mark: Partial<Record<WaKind, Doc>> = { invite: { invited: "Yes" }, remind: { remAt: today }, stay: { staySent: today } };
  if (mark[kind]) {
    const ops: Op[] = ((st.guests ?? []) as Row[]).filter((g) => ids.has(String(g.id))).map((g) => ({ c: "guests", id: g.id, r: { ...g, ...mark[kind] } }));
    await savePlanner(payload, planId, by, role, ops, `Sent ${list.length} ${TEMPLATES[kind].label.toLowerCase()} message${list.length > 1 ? "s" : ""} on WhatsApp`).catch((e) => console.error("[wa] mark", e));
  }
  void runWaQueue(payload).catch((e) => console.error("[wa] queue", e));
  return { ok: true, queued: list.length, now: sendingHours() };
}
/** Stops what hasn't gone out yet, and gives the credits back. */
export async function waCancel(payload: Payload, planner: Doc) {
  const r = await payload.update({ collection: S, where: { and: [{ planner: { equals: String(planner.id) } }, { status: { equals: "queued" } }] }, data: { status: "cancelled" } as never, depth: 0, overrideAccess: true });
  if (r.docs.length) await moveCredits(payload, String(planner.id), r.docs.length);
  return { ok: true, cancelled: r.docs.length };
}

/* ---------- sending ---------- */
let running: Promise<{ sent: number; failed: number }> | null = null;
/** Sends what is waiting, a few at a time, for up to 45 seconds. Called after "Send" and every five minutes by the cron job. */
export async function runWaQueue(payload: Payload, o: { now?: number; budgetMs?: number } = {}) {
  if (running) return running;
  running = queueOnce(payload, o);
  try { return await running; } finally { running = null; }
}
async function queueOnce(payload: Payload, { now, budgetMs = 45_000 }: { now?: number; budgetMs?: number }) {
  const out = { sent: 0, failed: 0 }, began = Date.now();
  if (!waReady() || !sendingHours(now)) return out;
  const cfg = await waConfig(payload);
  if (cfg.mode === "soon") return out;
  // A message left half-way by a restart: we can't know if it went, so it counts as failed rather than being sent twice.
  const stuck = await payload.update({ collection: S, where: { and: [{ status: { equals: "sending" } }, { claimedAt: { less_than: new Date(Date.now() - 10 * 60_000).toISOString() } }] }, data: { status: "failed", error: "It was interrupted, so it may not have arrived" } as never, depth: 0, overrideAccess: true });
  for (const d of stuck.docs as Doc[]) await moveCredits(payload, idOf(d.planner), 1);
  while (Date.now() - began < budgetMs) {
    const batch = (await payload.find({ collection: S, where: { status: { equals: "queued" } }, sort: "createdAt", limit: 8, depth: 0, overrideAccess: true })).docs as Doc[];
    if (!batch.length) break;
    let stop = false;
    await Promise.all(batch.map(async (d) => {
      const got = await payload.update({ collection: S, where: { and: [{ id: { equals: d.id } }, { status: { equals: "queued" } }] }, data: { status: "sending", claimedAt: new Date().toISOString(), tries: (d.tries ?? 0) + 1 } as never, depth: 0, overrideAccess: true });
      if (!got.docs.length) return; // cancelled, or taken by another server
      const set = (data: Doc) => payload.update({ collection: S, id: d.id, data: data as never, depth: 0, overrideAccess: true });
      const fail = async (error: string) => { await set({ status: "failed", error }); await moveCredits(payload, idOf(d.planner), 1); out.failed++; };
      try {
        if ((await payload.count({ collection: X, where: { phone: { equals: d.phone } }, overrideAccess: true })).totalDocs) return await fail("They asked for no more messages");
        const r = await graph(`${process.env.WA_PHONE_ID}/messages`, sendBody({ to: d.phone, kind: d.kind, lang: d.lang === "hi" ? "hi" : "en", params: d.params ?? [], sendId: String(d.id), secret: secret() }));
        const waId = String(r.messages?.[0]?.id ?? "");
        if (!waId) return await fail("WhatsApp didn't accept it");
        await set({ status: "sent", waId });
        out.sent++;
      } catch (e) {
        const x = e as { code?: number; http?: number; message?: string };
        // Too fast, or Meta is having trouble: wait for the next run. Anything else won't get better by itself.
        const later = [4, 80007, 130429, 131048, 131056].includes(x.code ?? 0) || (x.http ?? 0) >= 500;
        if (later && (d.tries ?? 0) < 5) { stop = true; await set({ status: "queued" }); } else await fail(x.http ? String(x.message) : "It couldn't be sent. Please try again.");
      }
    }));
    if (stop) break;
  }
  return out;
}

/* ---------- what guests do ---------- */
export async function waEvents(payload: Payload, events: WaEvent[]) {
  for (const e of events) {
    try {
      if (e.t === "status") await onStatus(payload, e);
      else if (e.t === "rsvp") await onRsvp(payload, e);
      else if (e.t === "stop") { if (!(await payload.count({ collection: X, where: { phone: { equals: e.from } }, overrideAccess: true })).totalDocs) await payload.create({ collection: X, data: { phone: e.from } as never, depth: 0, overrideAccess: true }); await say(e.from, "Done. You won't get any more wedding messages from us. Reply START if you change your mind."); }
      else { await payload.delete({ collection: X, where: { phone: { equals: e.from } }, overrideAccess: true }); await say(e.from, "You'll get wedding messages again. Reply STOP any time."); }
    } catch (x) {
      console.error("[wa] event", e.t, x);
    }
  }
}
const RANK: Record<string, number> = { queued: 0, sending: 1, sent: 2, delivered: 3, read: 4, failed: 5 };
async function onStatus(payload: Payload, e: Extract<WaEvent, { t: "status" }>) {
  const d = (await payload.find({ collection: S, where: { waId: { equals: e.id } }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as Doc | undefined;
  // Updates can arrive late or twice: only ever move forward, and never undo a delivery.
  if (!d || d.status === "failed" || (RANK[e.status] ?? 0) <= (RANK[d.status] ?? 0) || (e.status === "failed" && RANK[d.status] >= RANK.delivered)) return;
  const r = await payload.update({ collection: S, where: { and: [{ id: { equals: d.id } }, { status: { equals: d.status } }] }, data: { status: e.status, ...(e.status === "failed" ? { error: e.error || "WhatsApp couldn't deliver it" } : {}) } as never, depth: 0, overrideAccess: true });
  if (e.status === "failed" && r.docs.length) await moveCredits(payload, idOf(d.planner), 1);
}
async function onRsvp(payload: Payload, e: Extract<WaEvent, { t: "rsvp" }>) {
  const d = (await payload.findByID({ collection: S, id: e.send, depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
  if (!d || String(d.phone) !== e.from) return; // a forwarded message can't answer for the family it was sent to
  const planner = (await payload.findByID({ collection: "planners", id: idOf(d.planner), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
  if (!planner) return;
  const ids = new Set((Array.isArray(d.guests) ? d.guests : []).map(String)), v = e.yes ? "C" : "N";
  const ops: Op[] = ((((planner.state ?? {}) as State).guests ?? []) as Row[]).filter((g) => ids.has(g.id)).map((g) => {
    const fn: Record<string, string> = {};
    for (const [k, x] of Object.entries((g.fn ?? {}) as Record<string, string>)) fn[k] = x ? v : x;
    return { c: "guests", id: g.id, r: { ...g, rsvp: e.yes ? "Confirmed" : "Declined", fn } };
  });
  if (!ops.length) return;
  // Kept on the message first, so the couple still sees the answer if the planner is read-only by now.
  await payload.update({ collection: S, id: d.id, data: { answer: e.yes ? "yes" : "no", status: "read" } as never, depth: 0, overrideAccess: true });
  await savePlanner(payload, String(planner.id), "WhatsApp reply", "owner", ops, `${d.name} said ${e.yes ? "yes" : "no"} on WhatsApp`);
  const links = await inviteLinks(payload, planner), g = (ops[0] as { r: Row }).r, link = links.live ? links.of(String(g.group || g.name || "")) : "";
  await say(e.from, e.yes ? `Wonderful! We've told the family you're coming. 🎉${link ? `\n\nHow many of you, and for which functions? Tell them here: ${link}` : ""}` : "Thank you for letting us know. The family will miss you. If your plans change, just tap the other button.");
}
/** A plain reply, allowed because the guest has just written to us. */
const say = (to: string, body: string) => graph(`${process.env.WA_PHONE_ID}/messages`, { messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } }).then(() => {}, (e) => console.error("[wa] reply", e));

/* ---------- buying credits ---------- */
export async function markWaPaid(payload: Payload, orderId: string, paymentId?: string) {
  const d = (await payload.find({ collection: "planners", where: { waOrderId: { equals: orderId } }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as Doc | undefined;
  if (!d) return { found: false as const };
  const r = await payload.update({ collection: "planners", where: { and: [{ waOrderId: { equals: orderId } }, { waOrderPaid: { not_equals: true } }] }, data: { waOrderPaid: true, ...(paymentId ? { waPaymentId: paymentId } : {}) } as never, depth: 0, overrideAccess: true });
  if (!r.docs.length) return { found: true as const, alreadyPaid: true };
  await moveCredits(payload, String(d.id), Number(d.waOrderCredits) || 0);
  return { found: true as const, alreadyPaid: false };
}
export const waHookUrl = () => `${siteUrl()}/api/wa/webhook`;

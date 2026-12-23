"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { THEMES, THEME_GROUPS, cleanPdf, familyPages, invitedTo, pagesOf, sortEvents, withTheme, type PdfConfig, type PdfEvent, type ThemeId } from "@/lib/pdfInvite/design";
import { FAITHS, PLAIN_EVENTS, type FaithId } from "@/lib/pdfInvite/faiths";
import { linksFor } from "@/lib/pdfInvite/links";
import { MARKS } from "@/lib/pdfInvite/marks";
import { sampleInvite } from "@/lib/pdfInvite/sample";
import { ApiError, api, readCred, readDraft, writeCred, writeDraft, type Cred, type Design, type Family } from "./api";
import { CardPreview, useCardFonts } from "./CardPreview";
import { EventEditor } from "./EventEditor";
import { SendTab } from "./SendTab";

type Meta = { live: boolean; preview: string; plan: string | null; linked: boolean; gu: Family[]; evm: boolean };
type Mine = { slug: string; preview?: string | null; state: Record<string, unknown>; paid: boolean; plan: string | null; unsaved: boolean; planner: { linked: boolean } };
type Tab = "events" | "cover" | "look" | "send";
const TABS: [Tab, string][] = [["events", "Events"], ["cover", "Cover"], ["look", "Look"], ["send", "Send"]];
const NEW: Meta = { live: false, preview: "", plan: null, linked: false, gu: [], evm: false };
const FROM_PLANNER = ["n", "d", "v"] as const;

/** Same link names as the server's guestSlugs(). */
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
function withSlugs(gu: Family[]) {
  const seen: Record<string, number> = {};
  return gu.map((g) => {
    let base = slugify(g.n) || "guest";
    if (base === "edit") base = "edit-guest";
    seen[base] = (seen[base] ?? 0) + 1;
    return { ...g, slug: seen[base] > 1 ? `${base}-${seen[base]}` : base };
  });
}
const designOf = (st: Record<string, unknown>): Design => ({
  b: String(st.b ?? ""), g: String(st.g ?? ""), date: String(st.date ?? ""), ev: (Array.isArray(st.ev) ? st.ev : []) as PdfEvent[], pdf: cleanPdf(st.pdf),
});
/** The names, families and events of an invite, to tell whether the example is still as it was. */
const detailsOf = ({ b, g, ev, pdf: { cover: { bp, gp, bg, gg } } }: Design) => JSON.stringify([b, g, ev, bp, gp, bg, gg]);
const hashParams = () => new URLSearchParams(window.location.hash.slice(1));
/**
 * Shows another address without telling the Next.js router (it watches window.history.replaceState). Otherwise it would
 * open the edit page afresh, in the middle of a payment.
 */
const setAddress = (url: string) => History.prototype.replaceState.call(window.history, window.history.state, "", url);
const myZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "Asia/Kolkata"; } };

function Toggle({ label, on, set, note }: { label: string; on: boolean; set: (v: boolean) => void; note?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#3b1f4a]" checked={on} onChange={(e) => set(e.target.checked)} />
      <span><span className="font-medium text-plum">{label}</span>{note && <span className="block text-muted">{note}</span>}</span>
    </label>
  );
}
type AreaProps = { label: string; rows: number; hint?: string; value: string; onFocus: () => void; set: (v: string) => void };
function Area({ label, rows, hint, value, onFocus, set }: AreaProps) {
  return <label><span className="lbl">{label}</span><textarea className="field" rows={rows} value={value} placeholder={hint} onFocus={onFocus} onChange={(e) => set(e.target.value)} /></label>;
}

/**
 * The PDF invite maker. Without a slug it starts from the example (kept on this device until it is saved); with one it
 * edits that invite: the same invite as /shaadi and the wedding planner, so names, events, guests and RSVPs are shared.
 */
export function Maker({ slug, sample, site }: { slug?: string; sample: Design; site: string }) {
  const [d, setD] = useState<Design>(sample), [meta, setMeta] = useState<Meta>(NEW);
  const [cred, setCred] = useState<Cred | null>(null), [phase, setPhase] = useState<"loading" | "ready" | "denied">("loading");
  const [status, setStatus] = useState<"" | "saving" | "saved" | "error">(""), [pending, setPending] = useState(false);
  const [held, setHeld] = useState(false), [toast, setToast] = useState(""), [embedded, setEmbedded] = useState(false);
  const [tab, setTab] = useState<Tab>("events"), [open, setOpen] = useState(-1), [at, setAt] = useState(0), [as, setAs] = useState("");
  const [other, setOther] = useState<Cred | null>(null), [group, setGroup] = useState<FaithId | "all" | null>(null);
  const now = useRef({ d, cred, held });
  const dirty = useRef(false), chain = useRef<Promise<unknown>>(Promise.resolve()), names = useRef<string[]>([]);
  const previewBox = useRef<HTMLDivElement>(null);
  useEffect(() => { now.current = { d, cred, held }; }, [d, cred, held]);

  const [cardSeen, setCardSeen] = useState(true);
  useEffect(() => {
    if (phase !== "ready" || !previewBox.current) return;
    const io = new IntersectionObserver(([e]) => setCardSeen(e.isIntersecting), { threshold: 0.2 });
    io.observe(previewBox.current);
    return () => io.disconnect();
  }, [phase]);

  const say = useCallback((m: string) => { setToast(m); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3500); return () => clearTimeout(t); }, [toast]);
  const tellPlanner = useCallback((type: string) => { if (window.parent !== window) window.parent.postMessage({ type }, window.location.origin); }, []);

  /* ---------- loading ---------- */
  const load = useCallback(async (c: Cred) => {
    const m = await api<Mine>("GET", `/shaadi/mine/${c.slug}`, undefined, c);
    const x = designOf(m.state);
    if (!m.state.pdf) x.pdf = { ...x.pdf, tz: myZone() };
    names.current = x.ev.map((e) => String(e.n ?? ""));
    dirty.current = false;
    setD(x); setPending(m.unsaved); setCred({ slug: m.slug, token: c.token });
    setMeta({ live: m.paid, preview: m.preview ?? "", plan: m.plan, linked: Boolean(m.planner?.linked), gu: (Array.isArray(m.state.gu) ? m.state.gu : []) as Family[], evm: m.state.evm === true });
    setPhase("ready");
    const lock = await api<{ held?: boolean }>("POST", `/shaadi/invites/${m.slug}`, { op: "lock" }, c).catch(() => null);
    setHeld(Boolean(lock?.held));
  }, []);
  useEffect(() => {
    const start = async () => {
      const h = hashParams(), em = h.get("em") === "1", key = h.get("k");
      setEmbedded(em);
      if (slug) {
        const c = key ? { slug, token: key } : [readCred(), readCred("shaadi")].find((x) => x?.slug === slug) ?? null;
        if (!c) { setPhase("denied"); return; }
        // Keep the private key out of the address bar; this device remembers it.
        if (key && !em) { writeCred(c); setAddress(window.location.pathname); }
        await load(c).catch(() => { if (em) tellPlanner("pt-pdf-pass"); setPhase("denied"); });
        return;
      }
      const mine = readCred();
      if (mine) { try { await load(mine); return; } catch { /* it was deleted: start again */ } }
      const old = readDraft();
      setD(old?.ev && old.pdf ? { ...old, pdf: cleanPdf(old.pdf) } : { ...sample, pdf: { ...sample.pdf, tz: myZone() } });
      setOther(readCred("shaadi"));
      setPhase("ready");
    };
    void start();
  }, [slug, sample, load, tellPlanner]);

  // Inside the planner: a fresh pass when the old one has run out, and fresh details whenever the page is opened again.
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent || !slug) return;
      const t = (e.data ?? {}) as { type?: string; key?: string };
      if (t.type === "pt-pdf-key" && t.key) void load({ slug, token: t.key }).catch(() => setPhase("denied"));
      if (t.type === "pt-pdf-show" && now.current.cred && !dirty.current) void load(now.current.cred).catch(() => tellPlanner("pt-pdf-pass"));
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [slug, load, tellPlanner]);

  /* ---------- saving ---------- */
  const edit = useCallback(() => {
    const x = now.current.d;
    const ren = x.ev.flatMap((e, i) => (!e.pk && names.current[i] && e.n?.trim() && names.current[i] !== e.n ? [[names.current[i], e.n]] : []));
    return { b: x.b, g: x.g, date: x.date, ev: x.ev, pdf: x.pdf, ren };
  }, []);
  const push = useCallback((publish = false): Promise<boolean> => {
    const work = async () => {
      const { cred: c, held: h } = now.current;
      if (!c || h) return false;
      const sent = edit();
      dirty.current = false; setStatus("saving");
      try {
        const r = await api<{ unsaved: boolean; ev?: PdfEvent[]; b?: string; g?: string }>("PUT", `/pdf-invites/${c.slug}`, { edit: sent, publish }, c);
        names.current = sent.ev.map((e) => String(e.n ?? ""));
        setPending(r.unsaved); setStatus("saved");
        // The planner may have changed its functions meanwhile: take its names, dates and venues.
        if (r.ev && !dirty.current) {
          const mine = JSON.stringify(sent.ev.map((e) => FROM_PLANNER.map((k) => e[k]))), theirs = JSON.stringify(r.ev.map((e) => FROM_PLANNER.map((k) => e[k])));
          if (mine !== theirs || r.b !== sent.b || r.g !== sent.g) { names.current = r.ev.map((e) => String(e.n ?? "")); setD((x) => ({ ...x, b: r.b ?? x.b, g: r.g ?? x.g, ev: r.ev! })); }
        }
        if (publish) tellPlanner("pt-pdf-changed");
        return true;
      } catch (e) {
        dirty.current = true; setStatus("error");
        if (e instanceof ApiError && e.status === 409) setHeld(true);
        else if (e instanceof ApiError && e.status === 403) tellPlanner("pt-pdf-pass");
        else say((e as Error).message);
        return false;
      }
    };
    const next = chain.current.then(work, work);
    chain.current = next;
    return next;
  }, [edit, say, tellPlanner]);
  const change = useCallback((x: Partial<Design>) => { dirty.current = true; setD((was) => ({ ...was, ...x })); }, []);
  const setPdf = (x: Partial<PdfConfig>) => change({ pdf: { ...d.pdf, ...x } });
  const setCover = (x: Partial<PdfConfig["cover"]>) => setPdf({ cover: { ...d.pdf.cover, ...x } });
  useEffect(() => {
    if (phase !== "ready" || !dirty.current) return;
    const t = setTimeout(() => { if (cred) void push(); else { writeDraft(d); setStatus("saved"); } }, 900);
    return () => clearTimeout(t);
  }, [d, cred, phase, push]);
  // Leaving the page: send what is still waiting, and let go of the editing lease.
  useEffect(() => {
    const flush = () => {
      const { cred: c, held: h, d: x } = now.current;
      if (!c) { if (dirty.current) writeDraft(x); return; }
      if (dirty.current && !h) { dirty.current = false; void api("PUT", `/pdf-invites/${c.slug}`, { edit: edit() }, c, true).catch(() => {}); }
    };
    const hidden = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", flush); document.addEventListener("visibilitychange", hidden);
    return () => { window.removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", hidden); };
  }, [edit]);
  useEffect(() => {
    if (!cred || held) return;
    const t = setInterval(() => { api<{ held?: boolean }>("POST", `/shaadi/invites/${cred.slug}`, { op: "lock" }, cred).then((r) => setHeld(Boolean(r.held))).catch(() => {}); }, 20_000);
    return () => clearInterval(t);
  }, [cred, held]);

  const ensure = useCallback(async (): Promise<Cred> => {
    if (now.current.cred) { await push(); return now.current.cred; }
    const x = now.current.d;
    // The invite website starts empty instead of with its own example families and photos.
    const state = { b: x.b, g: x.g, date: x.date, ev: x.ev, pdf: x.pdf, fam: "", story: "", hs: [], js: [], ph: [], gu: [], grp: [] };
    const r = await api<Cred & { preview?: string }>("POST", "/shaadi/invites", { state, want: slugify(`${x.b}-${x.g}`) });
    const c = { slug: r.slug, token: r.token };
    writeCred(c); writeDraft(null); dirty.current = false; names.current = x.ev.map((e) => String(e.n ?? ""));
    setCred(c); now.current = { ...now.current, cred: c };
    setMeta((m) => ({ ...m, preview: r.preview ?? "" }));
    setAddress(`/pdf-invites/edit/${c.slug}`);
    return c;
  }, [push]);
  const publish = async () => {
    try { if (!cred) { await ensure(); setStatus("saved"); say("Saved. This device remembers your invite."); return true; } } catch (e) { say((e as Error).message); return false; }
    const ok = await push(true);
    if (ok) say(meta.live ? "Saved. Every PDF now has your latest details." : "Saved");
    return ok;
  };
  const onPaid = (plan: string) => { setMeta((m) => ({ ...m, live: true, plan })); void push(true); tellPlanner("pt-pdf-changed"); say("Payment received. Your PDFs are ready to send."); };

  /* ---------- preview ---------- */
  const families = useMemo(() => withSlugs(meta.gu), [meta.gu]);
  const guest = families.find((f) => f.slug === as) ?? null;
  const pages = useMemo(() => (guest ? familyPages : pagesOf)(d.ev.filter((e) => invitedTo(e, guest)), d.pdf, meta.evm), [d.ev, d.pdf, guest, meta.evm]);
  const links = useMemo(() => linksFor(site, cred?.slug ?? "preview", guest?.slug), [site, cred?.slug, guest?.slug]);
  const couple = useMemo(() => ({ b: d.b, g: d.g }), [d.b, d.g]);
  const fonts = useCardFonts(useMemo(() => JSON.stringify([d.b, d.g, d.ev, d.pdf.cover, d.pdf.by, guest?.n ?? ""]), [d, guest]));
  const page = pages[Math.min(at, pages.length - 1)];
  const order = sortEvents(d.ev, meta.evm);
  const showEvent = (e: PdfEvent) => { const i = pages.findIndex((p) => p.events.includes(e)); if (i >= 0) setAt(i); };
  const setEvent = (i: number, e: PdfEvent) => change({ ev: d.ev.map((x, j) => (j === i ? e : x)) });
  const addEvent = (n = "New event") => {
    const e: PdfEvent = { n, d: "", v: "", x: "" }, ev = [...d.ev, e];
    change({ ev }); setOpen(d.ev.length); setAs("");
    setAt(Math.max(0, pagesOf(ev, d.pdf, meta.evm).findIndex((p) => p.events.includes(e))));
  };
  const faith = THEMES[d.pdf.theme].faith, mark = THEMES[d.pdf.theme].mark;
  const has = new Set(d.ev.map((e) => e.n?.trim().toLowerCase()));
  const ideas = (faith ? FAITHS[faith].events : PLAIN_EVENTS).filter((n) => !has.has(n.toLowerCase()));
  const shown = group ?? faith ?? "all";
  /** A new theme. While the example wedding is untouched, it changes to an example of the theme's own faith. */
  const pickTheme = (theme: ThemeId) => {
    const next = THEMES[theme].faith, pdf = withTheme(d.pdf, theme);
    if (cred || next === faith || detailsOf(d) !== detailsOf(faith ? sampleInvite(new Date(), faith) : sample)) { change({ pdf }); return; }
    const x = next ? sampleInvite(new Date(), next) : sample, { bp, gp, bg, gg } = x.pdf.cover;
    change({ ...x, pdf: { ...pdf, cover: { ...pdf.cover, bp, gp, bg, gg } } }); setOpen(-1); setAt(0);
  };

  if (phase === "loading") return <main className="grid min-h-dvh place-items-center text-muted">Loading your invite…</main>;
  if (phase === "denied") {
    return (
      <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-3 px-5 text-center">
        <h1 className="font-display text-3xl text-plum">Open your private edit link</h1>
        <p className="text-muted">{embedded ? "Getting a new key from your planner. If this stays, go back to another page and open PDF Invites again." : "This device doesn’t have the key to this invite. Use the edit link from your “Your invite is live” email, or open it from your wedding planner."}</p>
        {!embedded && <Link className="btn btn-pri mx-auto" href="/pdf-invites/create">Make a new invite</Link>}
      </main>
    );
  }
  const statusText = status === "saving" ? "Saving…" : status === "error" ? "Not saved" : pending && meta.live ? "Draft saved" : status === "saved" ? (cred ? "Saved" : "Saved on this device") : "";

  return (
    <div className="min-h-dvh pb-24 lg:pb-8">
      <header className="sticky top-0 z-20 border-b border-line bg-cream/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          {!embedded && <Link href="/pdf-invites" className="btn btn-sm" aria-label="Back to PDF invites">←</Link>}
          <h1 className="min-w-0 flex-1 truncate font-display text-xl text-plum">{d.b || "Bride"} &amp; {d.g || "Groom"}</h1>
          <span role="status" className="hidden text-sm text-muted sm:block">{statusText}</span>
          <button type="button" className="btn btn-pri" disabled={held || status === "saving"} onClick={() => publish()}>{meta.live ? "Save for guests" : "Save"}</button>
        </div>
      </header>

      {held && (
        <div className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4">
          <p className="text-sm text-maroon">This invite is open in another tab or on another device, so changes here won’t save.</p>
          <button type="button" className="btn btn-sm" onClick={() => cred && api("POST", `/shaadi/invites/${cred.slug}`, { op: "lock", take: true }, cred).then(() => load(cred)).catch((e: Error) => say(e.message))}>Edit here instead</button>
        </div>
      )}
      {!cred && other && (
        <div className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4">
          <p className="text-sm text-plum">You already have an invite on this device. Use its names, events and guests?</p>
          <button type="button" className="btn btn-sm" onClick={() => load(other).then(() => { writeCred(other); setOther(null); setAddress(`/pdf-invites/edit/${other.slug}`); }).catch((e: Error) => say(e.message))}>Use that invite</button>
        </div>
      )}

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
        <aside ref={previewBox} aria-label="Preview" className="order-first scroll-mt-20 lg:order-last lg:sticky lg:top-20 lg:self-start">
          {page ? (
            <>
              <CardPreview page={page} cfg={d.pdf} names={couple} guest={guest?.n} links={links} fonts={fonts} label={page.card === "cover" ? "Cover page" : `${page.events.map((e) => e.n).join(" and ")} card`} className="mx-auto block max-h-[62vh] w-auto max-w-full rounded-lg shadow-[0_16px_44px_-18px_rgb(59_31_74/0.45)] lg:max-h-[calc(100dvh-13rem)]" />
              <div className="mt-3 flex items-center justify-center gap-3">
                <button type="button" className="btn btn-sm" aria-label="Previous page" disabled={at <= 0} onClick={() => setAt(Math.max(0, Math.min(at, pages.length - 1) - 1))}>←</button>
                <span className="text-sm text-muted">Page {Math.min(at, pages.length - 1) + 1} of {pages.length}</span>
                <button type="button" className="btn btn-sm" aria-label="Next page" disabled={at >= pages.length - 1} onClick={() => setAt(at + 1)}>→</button>
              </div>
            </>
          ) : <p className="box text-center text-sm text-muted">This family isn’t invited to any event in the PDF yet.</p>}
          {families.length > 0 && (
            <label className="mx-auto mt-3 flex max-w-xs items-center gap-2 text-sm"><span className="shrink-0 text-muted">See it as</span>
              <select className="field" value={as} onChange={(e) => { setAs(e.target.value); setAt(0); }}><option value="">Everyone</option>{families.map((f) => <option key={f.slug} value={f.slug}>{f.n}</option>)}</select>
            </label>
          )}
        </aside>

        <div className="min-w-0">
          <div role="tablist" aria-label="Sections" className="mb-4 grid grid-cols-4 gap-1 rounded-full border border-line bg-paper p-1">
            {TABS.map(([id, label]) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls="panel" aria-selected={tab === id} onClick={() => { setTab(id); if (id === "cover") setAt(0); }} className={`min-h-10 cursor-pointer rounded-full text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-plum ${tab === id ? "bg-plum text-white" : "text-plum hover:bg-plum/5"}`}>{label}</button>)}
          </div>
          <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === "events" && (
              <div className="grid gap-3">
                {!cred && <p className="text-sm text-muted">This is an example wedding. Change the names, dates and venues to yours.</p>}
                {order.map((e, k) => {
                  const i = d.ev.indexOf(e);
                  return <EventEditor key={e.pk ?? i} e={e} cfg={d.pdf} prev={order[k - 1]} linked={meta.linked} open={open === i} onToggle={() => { setOpen(open === i ? -1 : i); showEvent(e); }} onChange={(x) => setEvent(i, x)} onRemove={meta.linked && e.pk ? undefined : () => { if (window.confirm(`Delete ${e.n || "this event"}?`)) { names.current = names.current.filter((_, j) => j !== i); change({ ev: d.ev.filter((_, j) => j !== i) }); setOpen(-1); } }} />;
                })}
                {meta.linked ? <p className="text-sm text-muted">Add or remove functions in your wedding planner and they appear here.</p> : (
                  <div className="box grid gap-3">
                    {ideas.length > 0 && d.ev.length < 30 && (
                      <div role="group" aria-labelledby="ideas">
                        <h2 id="ideas" className="lbl">Add a page for another event</h2>
                        <div className="flex flex-wrap gap-2">
                          {ideas.map((n) => <button key={n} type="button" className="min-h-10 rounded-full border border-line bg-white px-3.5 text-sm text-plum hover:border-plum" onClick={() => addEvent(n)}>+ {n}</button>)}
                        </div>
                      </div>
                    )}
                    <button type="button" className="btn justify-self-start" disabled={d.ev.length >= 30} onClick={() => addEvent()}>+ Add event</button>
                    <p className="text-sm text-muted">{d.ev.length >= 30 ? "That is the most events an invite can have." : "Every event gets its own page in the PDF, on a card that suits it."}</p>
                  </div>
                )}
              </div>
            )}
            {tab === "cover" && (
              <div className="box grid gap-4">
                <Toggle label="Start with a cover page" on={d.pdf.cover.on} set={(on) => setCover({ on })} note={"The couple, their parents and grandparents."} />
                <div className="grid grid-cols-2 gap-3">
                  <label><span className="lbl">Bride</span><input className="field" value={d.b} maxLength={60} disabled={meta.linked} onChange={(e) => change({ b: e.target.value })} /></label>
                  <label><span className="lbl">Groom</span><input className="field" value={d.g} maxLength={60} disabled={meta.linked} onChange={(e) => change({ g: e.target.value })} /></label>
                </div>
                {meta.linked && <p className="-mt-2 text-xs text-muted">Names come from your wedding planner’s settings.</p>}
                {d.pdf.cover.on && (
                  <>
                    {mark && <Toggle label={`Show the symbol (${MARKS[mark].name})`} on={d.pdf.cover.mark} set={(on) => { setCover({ mark: on }); setAt(0); }} note="The symbol at the top of the cover." />}
                    <Area label="Opening line" rows={2} value={d.pdf.cover.head} onFocus={() => setAt(0)} set={(v) => setCover({ head: v })} hint="e.g. a blessing in your own language" />
                    <Area label="Verse or quote" rows={5} value={d.pdf.cover.quote} onFocus={() => setAt(0)} set={(v) => setCover({ quote: v })} />
                    <Area label="Invitation line" rows={3} value={d.pdf.cover.intro} onFocus={() => setAt(0)} set={(v) => setCover({ intro: v })} />
                    <div className="grid gap-3 sm:grid-cols-2"><Area label="Bride’s parents" rows={3} value={d.pdf.cover.bp} onFocus={() => setAt(0)} set={(v) => setCover({ bp: v })} hint={"D/O Mrs. … and\nMr. …"} /><Area label="Groom’s parents" rows={3} value={d.pdf.cover.gp} onFocus={() => setAt(0)} set={(v) => setCover({ gp: v })} hint={"S/O Mrs. … and\nMr. …"} /></div>
                    <Area label="Heading for grandparents" rows={1} value={d.pdf.cover.bless} onFocus={() => setAt(0)} set={(v) => setCover({ bless: v })} />
                    <div className="grid gap-3 sm:grid-cols-2"><Area label="Bride’s grandparents" rows={5} value={d.pdf.cover.bg} onFocus={() => setAt(0)} set={(v) => setCover({ bg: v })} /><Area label="Groom’s grandparents" rows={5} value={d.pdf.cover.gg} onFocus={() => setAt(0)} set={(v) => setCover({ gg: v })} /></div>
                    <Toggle label="Greet each family by name" on={d.pdf.hi} set={(hi) => setPdf({ hi })} note={"Adds “Dear Sharma Family” to personal PDFs."} />
                  </>
                )}
              </div>
            )}
            {tab === "look" && (
              <div className="grid gap-4">
                <fieldset className="box">
                  <legend className="sr-only">Theme</legend>
                  <h2 className="lbl">Theme</h2>
                  <p className="mb-3 text-sm text-muted">Changes the artwork and colours on every card. What you wrote stays the same.</p>
                  <div role="group" aria-label="Themes by wedding" className="mb-3 flex flex-wrap gap-2">
                    {THEME_GROUPS.map((x) => (
                      <button key={x.id} type="button" aria-pressed={shown === x.id} className={`min-h-10 rounded-full border px-3.5 text-sm ${shown === x.id ? "border-plum bg-plum text-white" : "border-line bg-white text-plum hover:border-plum"}`} onClick={() => setGroup(x.id)}>{x.name}</button>
                    ))}
                  </div>
                  {shown !== "all" && <p className="mb-3 text-sm text-muted">These come with an opening line, a verse and a symbol. You can change or remove each one in the Cover tab.</p>}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {THEME_GROUPS.find((x) => x.id === shown)!.themes.map((id) => {
                      const dir = id === "classic" ? "" : `${id}/`, on = d.pdf.theme === id;
                      return (
                        <label key={id} className={`cursor-pointer rounded-xl border p-2 text-sm leading-snug has-focus-visible:outline-2 has-focus-visible:outline-plum ${on ? "border-plum bg-white ring-1 ring-plum" : "border-line"}`}>
                          <input type="radio" name="theme" className="sr-only" checked={on} onChange={() => pickTheme(id)} />
                          <span className="mb-2 grid grid-cols-2 gap-1">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {(["cover", "ceremony"] as const).map((c) => <img key={c} src={`/pdf-invites/thumb/${dir}${c}.webp`} alt="" width={240} height={360} loading="lazy" className="w-full rounded border border-line" />)}
                          </span>
                          <b className="block font-semibold text-plum">{THEMES[id].name}</b><span className="block text-xs text-muted">{THEMES[id].text}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <fieldset className="box">
                  <legend className="sr-only">Page look</legend>
                  <h2 className="lbl">Page look</h2>
                  <div className="grid grid-cols-2 gap-3">
                    {([[false, "Card only"], [true, "On a linen table"]] as const).map(([v, label]) => (
                      <label key={label} className={`cursor-pointer rounded-xl border p-2 text-center text-sm has-focus-visible:outline-2 has-focus-visible:outline-plum ${d.pdf.scene === v ? "border-plum bg-white ring-1 ring-plum" : "border-line"}`}>
                        <input type="radio" name="scene" className="sr-only" checked={d.pdf.scene === v} onChange={() => setPdf({ scene: v })} />
                        <CardPreview page={page} cfg={{ ...d.pdf, scene: v }} names={couple} links={links} fonts={fonts} label="" className="mx-auto mb-2 h-36 w-auto rounded-md" />{label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {d.pdf.theme === "classic" && (
                  <div className="box grid gap-4">
                    <Toggle label="Dogs on the Reception card" on={d.pdf.dogs} set={(dogs) => setPdf({ dogs })} />
                  </div>
                )}
                <div className="box grid gap-4">
                  <h2 className="lbl">Buttons guests can tap</h2>
                  <Toggle label="Directions" on={d.pdf.dir} set={(dir) => setPdf({ dir })} note={"Opens Google Maps. The address works too."} />
                  <Toggle label="Add to calendar" on={d.pdf.cal} set={(cal) => setPdf({ cal })} note={"Apple Calendar on iPhones, Google Calendar elsewhere."} />
                  <Toggle label="RSVP" on={d.pdf.rsvp} set={(rsvp) => setPdf({ rsvp })} note={meta.linked ? "Replies go straight into your planner’s Guest List." : "Replies are kept with your invite."} />
                  {d.pdf.rsvp && <label><span className="lbl">Reply by <span className="font-normal text-muted">(optional)</span></span><input className="field" maxLength={60} placeholder="1 August" value={d.pdf.by} onChange={(e) => setPdf({ by: e.target.value })} /></label>}
                  <label><span className="lbl">Time zone of the wedding</span>
                    <select className="field" value={d.pdf.tz} onChange={(e) => setPdf({ tz: e.target.value })}>{[...new Set([d.pdf.tz, "Asia/Kolkata", ...Intl.supportedValuesOf("timeZone")])].map((z) => <option key={z} value={z}>{z === "Asia/Kolkata" ? "India (Asia/Kolkata)" : z.replaceAll("_", " ")}</option>)}</select>
                    <span className="mt-1 block text-xs text-muted">So calendars show the right time for guests in other countries.</span>
                  </label>
                </div>
              </div>
            )}
            {tab === "send" && <SendTab previewCode={meta.preview} design={d} cred={cred} live={meta.live} plan={meta.plan} linked={meta.linked} pending={pending} site={site} families={families} setFamilies={(gu) => setMeta((m) => ({ ...m, gu }))} ensure={ensure} onPaid={onPaid} publish={publish} say={say} />}
          </div>
          {cred && !embedded && (
            <p className="mt-6 text-sm text-muted">
              Your private edit link opens this invite on any device. <button type="button" className="cursor-pointer font-semibold text-plum underline" onClick={() => { const u = `${site}/pdf-invites/edit/${cred.slug}#k=${cred.token}`; navigator.clipboard.writeText(u).then(() => say("Edit link copied. Keep it private."), () => window.prompt("Copy your edit link", u)); }}>Copy edit link</button>
            </p>
          )}
        </div>
      </div>
      <button type="button" hidden={cardSeen} className="btn btn-pri fixed right-4 bottom-4 z-20 shadow-lg lg:hidden" onClick={() => previewBox.current?.scrollIntoView({ behavior: "smooth" })}>See the card</button>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-30 grid place-items-center px-4 lg:bottom-6">{toast && <p className="rounded-full bg-plum px-5 py-2.5 text-center text-sm text-white shadow-lg">{toast}</p>}</div>
    </div>
  );
}

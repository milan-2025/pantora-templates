"use client";

import { useState } from "react";
import { invitedTo, nothingTicked } from "@/lib/pdfInvite/design";
import { fileNameFor } from "@/lib/pdfInvite/edit";
import { ZIP_BATCH, pdfUrl } from "@/lib/pdfInvite/links";
import { Checkout } from "./Checkout";
import { PreviewLink } from "./PreviewLink";
import { api, sessionId, type Cred, type Design, type Family } from "./api";

type Props = {
  design: Design; cred: Cred | null; live: boolean; plan: string | null; linked: boolean; pending: boolean; site: string;
  previewCode: string; families: (Family & { slug: string })[]; setFamilies: (g: Family[]) => void;
  ensure: () => Promise<Cred>; onPaid: (plan: string) => void; publish: () => Promise<boolean>; say: (m: string) => void;
};
const MSG = "Dear {name}, with great joy we invite you to our wedding. Your invitation is here: {pdf}\nTap the buttons on it for directions, your calendar and to RSVP.\nWith love, {couple}";
const waNumber = (p: string) => { const d = p.replace(/[^\d+]/g, ""); return d.startsWith("+") ? d.slice(1) : d.length === 10 ? `91${d}` : d.replace(/^0+/, ""); };
const readMsg = () => { try { return localStorage.getItem("pdfinvite.msg") || MSG; } catch { return MSG; } };

export function SendTab(o: Props) {
  const { design, cred, live, plan, linked, families, site, say } = o;
  const [msg, setMsg] = useState(readMsg), [q, setQ] = useState(""), [only, setOnly] = useState(false);
  const [busy, setBusy] = useState(""), [add, setAdd] = useState({ n: "", p: "", skip: [] as string[] });
  const couple = `${design.b} & ${design.g}`, personal = live && (plan === "premium" || plan === "royal");

  if (!live || !cred) {
    return (
      <div className="grid gap-4">
        <PreviewLink url={cred && o.previewCode ? pdfUrl(site, cred.slug, null, o.previewCode) : ""} ensure={o.ensure} say={say} />
        <div className="box">
          <h2 className="font-display text-2xl text-plum">Send the final PDF invites</h2>
          <p className="mt-1 mb-4 text-sm text-muted">Pick a plan to remove the watermark and send the PDFs. RSVPs start coming in right away.</p>
          <Checkout current={null} ensure={o.ensure} onPaid={o.onPaid} />
        </div>
      </div>
    );
  }

  const urlFor = (f: { slug: string } | null) => pdfUrl(site, cred.slug, f?.slug);
  const nameFor = (f: Family | null) => fileNameFor(couple, f?.n);
  const textFor = (f: (Family & { slug: string }) | null) => msg.replaceAll("{name}", f?.n ?? "family and friends").replaceAll("{pdf}", urlFor(f)).replaceAll("{couple}", couple);
  const save = (blob: Blob, name: string) => {
    const a = document.createElement("a"), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60_000);
  };
  const file = async (f: (Family & { slug: string }) | null) => {
    const r = await fetch(`${new URL(urlFor(f)).pathname}?dl=1`);
    if (!r.ok || !r.headers.get("content-type")?.includes("pdf")) throw new Error("Couldn't make the PDF. Please try again.");
    return new File([await r.blob()], nameFor(f), { type: "application/pdf" });
  };
  const mark = async (f: Family & { slug: string }, on: boolean) => {
    const g = families.map((x) => { const { slug: s, ...rest } = x; return s === f.slug ? { ...rest, s: on ? rest.s || Date.now() : undefined } : rest; });
    o.setFamilies(g);
    try { await api("POST", `/pdf-invites/${cred.slug}`, { sent: [f.slug], on }, cred); } catch (e) { say((e as Error).message); }
  };
  const run = async (id: string, work: () => Promise<void>) => { setBusy(id); try { await work(); } catch (e) { say((e as Error).message); } setBusy(""); };
  const download = (f: (Family & { slug: string }) | null) => run(`d${f?.slug ?? ""}`, async () => { const x = await file(f); save(x, x.name); });
  /** Phones share the PDF itself (WhatsApp, Mail, Messages…); computers without sharing get the download. */
  const share = (f: (Family & { slug: string }) | null) => run(`s${f?.slug ?? ""}`, async () => {
    const x = await file(f);
    if (!navigator.canShare?.({ files: [x] })) { save(x, x.name); say("Downloaded. Attach it to your message."); return; }
    try { await navigator.share({ files: [x], title: couple }); if (f) await mark(f, true); }
    catch (e) { if ((e as Error).name === "NotAllowedError") { save(x, x.name); say("Downloaded. Attach it to your message."); } else if ((e as Error).name !== "AbortError") throw e; }
  });
  const whatsapp = (f: (Family & { slug: string }) | null) => {
    window.open(`https://wa.me/${f ? waNumber(f.p) : ""}?text=${encodeURIComponent(textFor(f))}`, "_blank", "noopener");
    if (f) void mark(f, true);
  };
  const copy = (f: { slug: string } | null) => navigator.clipboard.writeText(urlFor(f)).then(() => say("Link copied"), () => window.prompt("Copy this link", urlFor(f)));
  const zip = () => run("zip", async () => {
    const parts = Math.ceil(families.length / ZIP_BATCH);
    let made = 0;
    for (let i = 0; i < parts; i++) {
      say(parts > 1 ? `Making part ${i + 1} of ${parts}…` : "Making your PDFs…");
      const r = await fetch(`/api/pdf-invites/${cred.slug}/zip?part=${i}`, { headers: { "x-edit-token": cred.token, "x-edit-session": sessionId() } });
      if (r.status === 404) continue;
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error || "Couldn't make the download");
      save(await r.blob(), parts > 1 ? `PDF invites ${i + 1} of ${parts}.zip` : "PDF invites.zip");
      made++;
    }
    say(made ? "Downloaded" : "No family is invited to an event in the PDF yet.");
  });
  const addFamily = () => run("add", async () => {
    if (!add.n.trim()) throw new Error("Please enter the family's name");
    const en = design.ev.filter((e) => !add.skip.includes(String(e.n))).map((e) => String(e.n));
    const r = await api<{ gu: Family[] }>("POST", `/pdf-invites/${cred.slug}`, { add: { n: add.n, p: add.p, ...(add.skip.length ? { en } : {}) } }, cred);
    o.setFamilies(r.gu); setAdd({ n: "", p: "", skip: [] }); say("Added");
  });

  const eventsOf = (f: Family) => design.ev.filter((e) => String(e.n ?? "").trim() && invitedTo(e, f));
  const list = families.filter((f) => (!only || !f.s) && f.n.toLowerCase().includes(q.trim().toLowerCase()));
  const sent = families.filter((f) => f.s).length;
  const buttons = (f: (Family & { slug: string }) | null) => (
    <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" className="btn btn-sm btn-pri" disabled={Boolean(busy)} onClick={() => share(f)}>{busy === `s${f?.slug ?? ""}` ? "Making PDF…" : "Send PDF"}</button>
      <button type="button" className="btn btn-sm" onClick={() => whatsapp(f)}>WhatsApp link</button>
      <button type="button" className="btn btn-sm" disabled={Boolean(busy)} onClick={() => download(f)}>Download</button>
      <button type="button" className="btn btn-sm" onClick={() => copy(f)}>Copy link</button>
      <a className="btn btn-sm" href={urlFor(f)} target="_blank" rel="noreferrer">Open</a>
    </div>
  );

  return (
    <div className="grid gap-4">
      {o.pending && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-[#fdf1d8] px-4 py-3 text-sm">
          <span>You have changes guests don’t see yet.</span>
          <button type="button" className="btn btn-sm btn-pri" onClick={() => o.publish()}>Save for guests</button>
        </div>
      )}
      <section className="box">
        <h2 className="font-display text-2xl text-plum">One PDF for everyone</h2>
        <p className="mt-1 text-sm text-muted">Shows the events open to all guests. Anyone with it can RSVP.</p>
        {buttons(null)}
      </section>
      {!personal ? (
        <section className="box">
          <h2 className="font-display text-2xl text-plum">A personal PDF for each family</h2>
          <p className="mt-1 mb-4 text-sm text-muted">Each family gets only the events they’re invited to, and their RSVP goes to the right names in your guest list.</p>
          <Checkout current={plan} need="premium" ensure={o.ensure} onPaid={o.onPaid} />
        </section>
      ) : (
        <section className="box">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl text-plum">A PDF for each family</h2>
            <span className="text-sm text-muted">{sent} of {families.length} sent</span>
          </div>
          <p className="mt-1 text-sm text-muted">Each PDF has only the events that family is invited to. {linked ? "Families and their events come from your planner’s Guest List." : ""}</p>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium text-plum">WhatsApp message</summary>
            <textarea className="field mt-2" rows={5} aria-label="WhatsApp message" value={msg} onChange={(e) => { setMsg(e.target.value); try { localStorage.setItem("pdfinvite.msg", e.target.value); } catch { /* private mode */ } }} />
            <p className="mt-1 text-xs text-muted">{"{name}, {pdf} and {couple} are filled in for each family."}</p>
          </details>
          {!linked && (
            <details className="mt-3 text-sm" open={!families.length}>
              <summary className="cursor-pointer font-medium text-plum">Add a family</summary>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <input className="field" placeholder="Name, e.g. Sharma Family" aria-label="Family name" maxLength={80} value={add.n} onChange={(e) => setAdd({ ...add, n: e.target.value })} />
                <input className="field" type="tel" placeholder="WhatsApp number (optional)" aria-label="WhatsApp number, optional" value={add.p} onChange={(e) => setAdd({ ...add, p: e.target.value })} />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2" role="group" aria-label="Invited to">
                {design.ev.filter((e) => e.n).map((e, i) => (
                  <label key={i} className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-[#3b1f4a]" checked={!add.skip.includes(String(e.n))} onChange={(x) => setAdd({ ...add, skip: x.target.checked ? add.skip.filter((s) => s !== e.n) : [...add.skip, String(e.n)] })} />{e.n}</label>
                ))}
              </div>
              <button type="button" className="btn btn-pri btn-sm mt-3" disabled={Boolean(busy)} onClick={addFamily}>Add family</button>
            </details>
          )}
          {families.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <input className="field flex-1 basis-40" type="search" placeholder="Find a family" aria-label="Find a family" value={q} onChange={(e) => setQ(e.target.value)} />
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-[#3b1f4a]" checked={only} onChange={(e) => setOnly(e.target.checked)} />Not sent yet</label>
              <button type="button" className="btn" disabled={Boolean(busy)} onClick={zip}>{busy === "zip" ? "Making PDFs…" : "Download all"}</button>
            </div>
          )}
          <ul className="mt-2 divide-y divide-line">
            {list.map((f) => {
              const ev = eventsOf(f), inPdf = ev.some((e) => !e.pdf?.off);
              return (
                <li key={f.slug} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><p className="truncate font-semibold text-plum">{f.n}</p><p className="text-sm text-muted">{ev.length ? ev.map((e) => e.n).join(", ") : "Not invited to any event yet"}</p>
                      {linked && ev.length > 0 && nothingTicked(f) && <p className="mt-1 text-sm text-maroon">No functions ticked in your Guest List, so they’ll see every event.</p>}
                      {ev.length > 0 && !inPdf && <p className="mt-1 text-sm text-maroon">None of their events are shown in the PDF.</p>}
                    </div>
                    <label className="flex shrink-0 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-[#3b1f4a]" checked={Boolean(f.s)} onChange={(e) => mark(f, e.target.checked)} />Sent</label>
                  </div>
                  {inPdf && buttons(f)}
                </li>
              );
            })}
            {!list.length && <li className="py-6 text-center text-sm text-muted">{families.length ? "No families match." : linked ? "Add families on your planner’s Guest List and they appear here." : "Add your first family above."}</li>}
          </ul>
        </section>
      )}
    </div>
  );
}

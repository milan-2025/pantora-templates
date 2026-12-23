"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Camera, CheckSquare, ChevronLeft, ChevronRight, Download, Eye, FileText, Loader2, Maximize2, MessageCircle, Pencil, Plus, Search, Square, Star, Trash2, Users, X, Zap } from "lucide-react";
import { ID_TYPES } from "@/lib/hostbook/features";
import { ID_RULES, checkEmail, checkId, checkPhone, isIndian, waLink, type Rec } from "@/lib/hostbook/core";
import { applyId, matchGuest, stillNeeds, undoFill } from "@/lib/hostbook/quick";
import { ID_ACCEPT, api, apiDownload, fileKind, uploadSigned } from "../api";
import { useStore } from "../store";
import { Badge, Button, Card, Empty, Field, Input, Locked, PageHead, Select, Sheet, Tabs, Textarea, fmtDay } from "../ui";
import { BookingRow } from "./Bookings";
import { IdScan, useIdScan } from "../IdScan";
import { NeedsDetails, QuickCheckin } from "./QuickCheckin";
import { go } from "../App";

const isForeign = (g: Rec) => Boolean(g.nationality) && !/^(india|indian|in)$/i.test(String(g.nationality).trim());
export const flagBadge = (g: Rec) => (g.flag === "blocked" ? <Badge tone="bad">Do not host</Badge> : g.flag === "flagged" ? <Badge tone="warn">Flagged</Badge> : g.flag === "vip" ? <Badge tone="ok">VIP</Badge> : null);

export function Guests({ query = "" }: { query?: string }) {
  const s = useStore();
  const [q, setQ] = useState(""), [tab, setTab] = useState<"all" | "repeat" | "flagged" | "noid" | "finish">("all");
  const addFor = new URLSearchParams(query).get("add");
  const [edit, setEdit] = useState<Rec | "new" | null>(addFor ? "new" : null);
  const stays = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of s.of("booking")) if (b.status !== "cancelled") for (const g of new Set([b.guestId, ...(b.guestIds ?? [])].filter(Boolean))) m.set(g, (m.get(g) ?? 0) + 1);
    return m;
  }, [s]);
  const list = s.of("guest").filter((g) => {
    const text = `${g.name} ${g.phone} ${g.phone2} ${g.email} ${g.city} ${g.idMasked}`.toLowerCase();
    if (q && !text.includes(q.toLowerCase())) return false;
    if (tab === "repeat") return (stays.get(g.id) ?? 0) > 1;
    if (tab === "flagged") return g.flag === "flagged" || g.flag === "blocked";
    if (tab === "finish") return Boolean(g.needsDetails);
    if (tab === "noid") return !g.idPhotos?.length && !g.idMasked;
    return true;
  }).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  // Bulk ID actions: pick guests, then view, download (.zip) or delete their IDs at once.
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkView, setBulkView] = useState<string[] | null>(null);
  const [bulkBusy, setBulkBusy] = useState("");
  const hasId = (g: Rec) => Boolean(g.idPhotos?.length);
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const chosen = [...picked].filter((id) => { const g = s.byId.get(id); return Boolean(g && hasId(g)); });
  const tooMany = () => { if (chosen.length <= 50) return false; s.toast("Choose up to 50 guests at a time", "bad"); return true; };
  const bulkZip = async () => {
    if (!chosen.length || tooMany()) return;
    setBulkBusy("zip");
    try { const r = await apiDownload("ids/zip", { guestIds: chosen }, "guest-ids.zip"); s.toast(r.missing ? `${r.missing} file(s) couldn't be added` : "Download started", r.missing ? "bad" : undefined); }
    catch (e) { s.toast((e as Error).message, "bad"); } finally { setBulkBusy(""); }
  };
  const bulkDelete = async () => {
    if (!chosen.length || tooMany()) return;
    const files = chosen.reduce((n, id) => n + (s.byId.get(id)?.idPhotos?.length ?? 0), 0);
    if (!confirm(`Delete ${files} ID file(s) of ${chosen.length} guest(s) now? This can't be undone. The guests and their written ID details stay.`)) return;
    setBulkBusy("del");
    try { const r = await api("ids/remove-many", { body: { guestIds: chosen } }); (r.items as Rec[]).forEach((it) => s.put(it)); setPicked(new Set()); s.toast(`${r.files} ID file(s) deleted`); }
    catch (e) { s.toast((e as Error).message, "bad"); } finally { setBulkBusy(""); }
  };
  const [quick, setQuick] = useState(false);
  const toFinish = s.of("guest").filter((g) => g.needsDetails).length;
  const onSaved = async (g: Rec) => {
    if (addFor) {
      const b = s.byId.get(addFor);
      if (b) await s.save("booking", { guestIds: [...new Set([...(b.guestIds ?? (b.guestId ? [b.guestId] : [])), g.id])], ...(b.guestId ? {} : { guestId: g.id, guestName: g.name }) }, b.id).catch(() => null);
      go(`booking/${addFor}`);
    } else go(`guest/${g.id}`);
  };
  return (
    <div>
      <PageHead title="Guests" sub={`${s.of("guest").length} in your guest register`} action={<div className="flex flex-wrap justify-end gap-2">{s.can("bookings") && s.of("listing").some((l) => !l.archived) && <Button onClick={() => setQuick(true)}><Zap className="size-4" /> Quick check-in</Button>}<Button tone="soft" onClick={() => setEdit("new")}><Plus className="size-4" /> Guest</Button></div>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "all", label: "All" }, { value: "repeat", label: "Returning" }, ...(s.has("guestFlags") ? [{ value: "flagged" as const, label: "Flagged" }] : []), { value: "noid", label: "No ID yet" }, ...(toFinish || tab === "finish" ? [{ value: "finish" as const, label: `Add details (${toFinish})` }] : [])]} />
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input className="pl-9" placeholder="Search name, phone, email, ID" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {s.can("ids") && <Button tone={picking ? "primary" : "soft"} onClick={() => { setPicking(!picking); setPicked(new Set()); }} title="Select guests to view, download or delete their IDs together"><CheckSquare className="size-4" /> {picking ? "Done" : "Select"}</Button>}
      </div>
      {picking && (
        <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white px-3 py-2 text-sm shadow-sm">
          <span className="font-semibold">{picked.size} selected</span>
          <span className="text-xs text-muted">{chosen.length} with ID files</span>
          <button className="text-xs font-semibold text-teal" onClick={() => setPicked(new Set(list.filter(hasId).map((g) => g.id)))}>Select all with ID</button>
          {picked.size > 0 && <button className="text-xs text-muted" onClick={() => setPicked(new Set())}>Clear</button>}
          <span className="flex-1" />
          <Button size="sm" tone="soft" disabled={!chosen.length} onClick={() => { if (!tooMany()) setBulkView(chosen); }}><Eye className="size-3.5" /> View IDs</Button>
          <Button size="sm" tone="soft" disabled={!chosen.length || bulkBusy === "zip"} onClick={bulkZip}>{bulkBusy === "zip" ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />} Download</Button>
          <Button size="sm" tone="danger" disabled={!chosen.length || bulkBusy === "del"} onClick={bulkDelete}>{bulkBusy === "del" ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />} Delete IDs</Button>
        </div>
      )}
      {list.length ? (
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          {list.map((g) => (
            <a key={g.id} href={`#guest/${g.id}`} onClick={(e) => { if (picking) { e.preventDefault(); toggle(g.id); } }} className={`flex items-center gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-ink/[.02] ${picking && picked.has(g.id) ? "bg-mist/60" : ""}`}>
              {picking && (picked.has(g.id) ? <CheckSquare className="size-5 shrink-0 text-teal" /> : <Square className="size-5 shrink-0 text-muted" />)}
              <div className="grid size-10 shrink-0 place-items-center rounded-full bg-mist font-semibold text-teal">{String(g.name || "?").slice(0, 1).toUpperCase()}</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5"><b className="truncate">{g.name}</b><NeedsDetails g={g} />{flagBadge(g)}{isForeign(g) && <Badge>{g.nationality}</Badge>}{(stays.get(g.id) ?? 0) > 1 && <Badge tone="teal">{stays.get(g.id)} stays</Badge>}</div>
                <div className="truncate text-xs text-muted">{[g.phone, g.city, g.idType && `${g.idType} ${g.idMasked ?? ""}`].filter(Boolean).join(" · ")}</div>
              </div>
              {picking && (hasId(g) ? <Badge tone="ok">ID</Badge> : <Badge>No ID</Badge>)}
              {g.rating ? <span className="flex items-center gap-0.5 text-xs text-sun"><Star className="size-3.5 fill-current" />{g.rating}</span> : null}
            </a>
          ))}
        </div>
      ) : <Empty icon={<Users />} title={q ? "No guests match" : "No guests yet"} text="Guests are added when you create a booking, or when guests fill in your online check-in link." />}
      {quick && <QuickCheckin onClose={() => setQuick(false)} onSaved={(id) => go(`booking/${id}`)} />}
      {bulkView && <BulkIdView ids={bulkView} onClose={() => setBulkView(null)} />}
      {edit && <GuestEditor guest={edit === "new" ? null : edit} onClose={() => { setEdit(null); if (addFor) go(`booking/${addFor}`); }} onSaved={onSaved} />}
    </div>
  );
}

export function GuestEditor({ guest, onClose, onSaved }: { guest: Rec | null; onClose: () => void; onSaved?: (g: Rec) => void }) {
  const s = useStore();
  const [f, setF] = useState<Record<string, any>>(() => ({ idType: "Aadhaar", nationality: "Indian", ...(guest ?? {}), idNumber: guest?.idNumber ?? "" })); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const foreign = isForeign(f as Rec);
  // Staff who can't see IDs can add one to a new guest, but not change a saved one.
  const typeId = !guest || s.can("ids");
  const scan = useIdScan({
    onRead: (r, photo) => setF((x) => applyId(x, typeId ? r : { ...r, idType: "", idNumber: "" }, photo)),
    onRemove: (photo) => setF((x) => undoFill(x, photo)),
  });
  // The guest is saved before the photos: if a photo fails, saving again mustn't add the guest twice.
  const [saved, setSaved] = useState("");
  const twin = !guest && f.idNumber ? matchGuest({ name: "", idNumber: f.idNumber, phone: "" }, s.of("guest").filter((g) => g.id !== saved), null, false, new Set()) : null;
  // Same checks as the server and the guest's check-in form. An untouched saved ID number (masked) isn't re-checked.
  const errs: Record<string, string | undefined> = {
    phone: checkPhone(f.phone).error, phone2: checkPhone(f.phone2).error, email: checkEmail(f.email).error,
    idNumber: f.idNumber ? checkId(f.idType || "Other", f.idNumber, { indian: isIndian(f.nationality) }).error : undefined,
    passport: f.passport && !String(f.passport).includes("•") ? checkId("Passport", f.passport, { indian: isIndian(f.nationality) }).error : undefined,
  };
  const [shown, setShown] = useState<Set<string>>(new Set());
  const touch = (k: string) => setShown((x) => new Set(x).add(k));
  const err = (k: string) => (shown.has(k) ? errs[k] : undefined);
  const save = async () => {
    if (Object.values(errs).some(Boolean)) { setShown(new Set(Object.keys(errs))); return s.toast(Object.values(errs).find(Boolean)!, "bad"); }
    setBusy(true);
    scan.skip();
    try {
      const data = { ...f };
      delete data._fills;
      if (guest && !s.can("ids")) delete data.idNumber;
      if (guest && s.can("ids") && !data.idNumber && guest.idMasked) delete data.idNumber;
      if (guest?.needsDetails) data.needsDetails = stillNeeds({ name: data.name, idNumber: data.idNumber, idMasked: guest.idMasked });
      const g = await s.save("guest", data, guest?.id ?? (saved || undefined));
      setSaved(g.id);
      await scan.upload(g.id);
      s.toast("Guest saved"); onClose(); onSaved?.(g);
    } catch (e) { s.toast((e as Error).message, "bad"); } finally { setBusy(false); }
  };
  return (
    <Sheet open onClose={onClose} title={guest ? "Edit guest" : "New guest"} footer={<><Button tone="ghost" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={busy}>{busy ? "Saving…" : scan.reading ? "Skip reading and save" : "Save"}</Button></>}>
      <div className="mb-4"><IdScan scan={scan} name={f.name} /></div>
      {twin && <p className={`mb-3 rounded-xl px-3 py-2 text-xs ${twin.flag === "blocked" ? "bg-rust/10 text-rust" : "bg-sun/20 text-[#8a5a10]"}`}>{twin.flag === "blocked" ? "On your do-not-host list with this ID: " : "Already in your guest register with this ID: "}<b>{twin.name}</b></p>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Full name (as on ID)" className="col-span-2"><Input value={f.name ?? ""} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Phone" hint={<Err m={err("phone")} />}><Input value={f.phone ?? ""} onBlur={() => touch("phone")} onChange={(e) => set("phone", e.target.value)} inputMode="tel" placeholder="98765 43210" /></Field>
        <Field label="Other phone" hint={<Err m={err("phone2")} />}><Input value={f.phone2 ?? ""} onBlur={() => touch("phone2")} onChange={(e) => set("phone2", e.target.value)} inputMode="tel" /></Field>
        <Field label="Email" className="col-span-2" hint={<Err m={err("email")} />}><Input type="email" value={f.email ?? ""} onBlur={() => touch("email")} onChange={(e) => set("email", e.target.value)} /></Field>
        <Field label="Home address" className="col-span-2"><Textarea rows={2} value={f.address ?? ""} onChange={(e) => set("address", e.target.value)} /></Field>
        <Field label="City"><Input value={f.city ?? ""} onChange={(e) => set("city", e.target.value)} /></Field>
        <Field label="Nationality"><Input value={f.nationality ?? ""} onChange={(e) => set("nationality", e.target.value)} /></Field>
        <Field label="Gender"><Select value={f.gender ?? ""} onChange={(e) => set("gender", e.target.value)} options={["", "Female", "Male", "Other"]} /></Field>
        <Field label="Age"><Input type="number" value={f.age ?? ""} onChange={(e) => set("age", e.target.value)} /></Field>
        <Field label="ID type"><Select value={f.idType ?? ""} onChange={(e) => set("idType", e.target.value)} options={ID_TYPES} /></Field>
        {typeId ? <Field label="ID number" hint={err("idNumber") ? <Err m={err("idNumber")} /> : guest?.idMasked && !f.idNumber ? `Saved: ${guest.idMasked}. Type to replace.` : ID_RULES[f.idType]?.hint}><Input value={f.idNumber ?? ""} onBlur={() => touch("idNumber")} onChange={(e) => set("idNumber", e.target.value)} placeholder={ID_RULES[f.idType]?.example} inputMode={f.idType === "Aadhaar" ? "numeric" : undefined} /></Field> : <Field label="ID number"><Input disabled value={guest?.idMasked ?? ""} /></Field>}
        {foreign && s.has("formC") && <>
          <p className="col-span-2 mt-2 text-xs font-semibold text-ink/70">For Form C (foreign guests)</p>
          <Field label="Passport no." hint={<Err m={err("passport")} />}><Input value={f.passport ?? ""} onBlur={() => touch("passport")} onChange={(e) => set("passport", e.target.value)} /></Field>
          <Field label="Passport expiry"><Input type="date" value={f.passportExpiry ?? ""} onChange={(e) => set("passportExpiry", e.target.value)} /></Field>
          <Field label="Visa no."><Input value={f.visa ?? ""} onChange={(e) => set("visa", e.target.value)} /></Field>
          <Field label="Visa type"><Input value={f.visaType ?? ""} onChange={(e) => set("visaType", e.target.value)} placeholder="e.g. e-Tourist" /></Field>
          <Field label="Visa expiry"><Input type="date" value={f.visaExpiry ?? ""} onChange={(e) => set("visaExpiry", e.target.value)} /></Field>
          <Field label="Arrived in India on"><Input type="date" value={f.arrivalInIndia ?? ""} onChange={(e) => set("arrivalInIndia", e.target.value)} /></Field>
          <Field label="Arrived from (city/country)"><Input value={f.arrivedFrom ?? ""} onChange={(e) => set("arrivedFrom", e.target.value)} /></Field>
          <Field label="Going next to"><Input value={f.nextDestination ?? ""} onChange={(e) => set("nextDestination", e.target.value)} /></Field>
        </>}
        {s.has("guestFlags") && <>
          <Field label="Flag"><Select value={f.flag ?? ""} onChange={(e) => set("flag", e.target.value)} options={[{ value: "", label: "None" }, { value: "vip", label: "VIP / great guest" }, { value: "flagged", label: "Flagged: be careful" }, { value: "blocked", label: "Do not host" }]} /></Field>
          <Field label="Your rating"><Select value={String(f.rating ?? "")} onChange={(e) => set("rating", e.target.value)} options={[{ value: "", label: "—" }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: "★".repeat(n) }))]} /></Field>
        </>}
        <Field label="Private notes" className="col-span-2"><Textarea value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></Field>
      </div>
    </Sheet>
  );
}

type IdLink = { side: string; url: string; download?: string; publicId: string; format?: string; both?: boolean; deleteAt: number };
const sideLabel = (p: { side: string; both?: boolean }) => (p.side === "front" && p.both ? "Front & back" : p.side === "visa" ? "Visa" : p.side === "back" ? "Back" : "Front");
const isPhoto = (p: { format?: string }) => !p.format || p.format === "jpg";

/** Full-screen view of ID photos, with download and previous / next (arrow keys work too). */
function IdLightbox({ items, start, onClose }: { items: (IdLink & { who?: string })[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const p = items[i];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((n) => Math.min(items.length - 1, n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [items.length, onClose]);
  if (!p) return null;
  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-black/95 text-white" role="dialog" aria-modal="true" aria-label="ID photo">
      <div className="flex items-center gap-2 px-3 py-2 text-sm">
        <span className="min-w-0 flex-1 truncate">{p.who ? `${p.who} · ` : ""}{sideLabel(p)}{items.length > 1 ? ` · ${i + 1} of ${items.length}` : ""}</span>
        {p.download && <a href={p.download} className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold hover:bg-white/25"><Download className="size-3.5" /> Download</a>}
        <a href={p.url} target="_blank" rel="noreferrer" className="hidden items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold hover:bg-white/25 sm:inline-flex"><Maximize2 className="size-3.5" /> Open</a>
        <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-full bg-white/15 hover:bg-white/25"><X className="size-4" /></button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-2" onClick={onClose}>
        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived private link, not for the image optimiser */}
        <img src={p.url} alt={`ID ${sideLabel(p)}`} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
        {i > 0 && <button onClick={(e) => { e.stopPropagation(); setI(i - 1); }} aria-label="Previous" className="absolute left-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/15 hover:bg-white/25"><ChevronLeft className="size-5" /></button>}
        {i < items.length - 1 && <button onClick={(e) => { e.stopPropagation(); setI(i + 1); }} aria-label="Next" className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/15 hover:bg-white/25"><ChevronRight className="size-5" /></button>}
      </div>
    </div>
  );
}

/** One ID file: a photo opens full screen; a PDF or Word file opens or downloads. */
function IdTile({ p, now, onOpen, onRemove }: { p: IdLink; now: number; onOpen: () => void; onRemove?: () => void }) {
  const days = Math.max(0, Math.ceil((p.deleteAt - now) / 864e5));
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      {isPhoto(p) ? (
        <button onClick={onOpen} className="group relative block w-full" title="View full size">
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived private link, not for the image optimiser */}
          <img src={p.url} alt={`ID ${sideLabel(p)}`} className="aspect-[4/3] w-full bg-sand object-contain" />
          <span className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-black/50 text-white opacity-80 group-hover:opacity-100"><Maximize2 className="size-3.5" /></span>
        </button>
      ) : (
        <a href={p.url} target="_blank" rel="noreferrer" className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-sand text-sm font-semibold text-teal">
          <FileText className="size-8" />{(p.format ?? "").toUpperCase()} document
          <span className="inline-flex items-center gap-1 text-xs font-medium">{p.format === "pdf" ? <><Eye className="size-3.5" /> Open</> : <><Download className="size-3.5" /> Download</>}</span>
        </a>
      )}
      <div className="flex items-center gap-2 px-2 py-1 text-[11px]">
        <span className="min-w-0 flex-1 truncate">{sideLabel(p)} · deletes in {days}d</span>
        {isPhoto(p) && <button onClick={onOpen} className="text-teal" title="View full size"><Eye className="size-3.5" /></button>}
        <a href={p.download ?? p.url} className="text-teal" title="Download"><Download className="size-3.5" /></a>
        {onRemove && <button onClick={onRemove} className="text-rust" title="Delete"><Trash2 className="size-3.5" /></button>}
      </div>
    </div>
  );
}

function IdPhotos({ g }: { g: Rec }) {
  const s = useStore();
  const [links, setLinks] = useState<IdLink[] | null>(null);
  const [busy, setBusy] = useState("");
  const [both, setBoth] = useState(false);
  const [full, setFull] = useState<number | null>(null);
  const photos = (g.idPhotos ?? []) as { side: string; deleteAt: number; publicId: string; format?: string; both?: boolean }[];
  // eslint-disable-next-line react-hooks/set-state-in-effect -- hide old links when the photos change
  useEffect(() => { setLinks(null); setFull(null); }, [g.idPhotos]);
  const view = async (open?: number) => {
    setBusy("view");
    try { const ps = (await api("ids/links", { body: { guestId: g.id } })).photos as IdLink[]; setLinks(ps); if (open !== undefined) setFull(open); }
    catch (e) { s.toast((e as Error).message, "bad"); } finally { setBusy(""); }
  };
  const upload = async (file: File, side: string) => {
    setBusy(side);
    try {
      const kind = fileKind(file);
      const sig = await api("ids/sign", { body: { guestId: g.id, kind } });
      await uploadSigned(sig, file);
      const r = await api("ids/add", { body: { guestId: g.id, publicId: sig.publicId, side, format: kind === "image" ? "jpg" : kind, both: side === "front" && both } });
      s.put(r.item); s.toast(kind === "image" ? "ID photo saved" : "ID document saved");
    } catch (e) { s.toast((e as Error).message, "bad"); } finally { setBusy(""); }
  };
  const remove = async (publicId: string) => {
    if (!confirm("Delete this ID photo now?")) return;
    try { const r = await api("ids/remove", { body: { guestId: g.id, publicId } }); s.put(r.item); setLinks(null); } catch (e) { s.toast((e as Error).message, "bad"); }
  };
  const downloadAll = async () => {
    setBusy("zip");
    try { const r = await apiDownload("ids/zip", { guestIds: [g.id] }, "guest-id.zip"); if (r.missing) s.toast(`${r.missing} file(s) couldn't be added`, "bad"); }
    catch (e) { s.toast((e as Error).message, "bad"); } finally { setBusy(""); }
  };
  const removeAll = async () => {
    if (!confirm(`Delete all ${photos.length} ID file(s) of ${g.name} now? The written ID details stay.`)) return;
    setBusy("del");
    try { const r = await api("ids/remove-many", { body: { guestIds: [g.id] } }); (r.items as Rec[]).forEach((it) => s.put(it)); s.toast("ID files deleted"); }
    catch (e) { s.toast((e as Error).message, "bad"); } finally { setBusy(""); }
  };
  const [now] = useState(() => Date.now());
  const days = (t: number) => Math.max(0, Math.ceil((t - now) / 864e5));
  const shots = (links ?? []).filter(isPhoto);
  const sides = both ? ["front", ...(isForeign(g) ? ["visa"] : [])] : ["front", "back", ...(isForeign(g) ? ["visa"] : [])];
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">ID photos</h2>
        {photos.length > 0 && s.can("ids") && <div className="flex flex-wrap gap-1.5">
          {!links && <Button size="sm" tone="soft" onClick={() => view()} disabled={busy === "view"}>{busy === "view" ? <Loader2 className="size-3.5 animate-spin" /> : <Eye className="size-3.5" />} View</Button>}
          <Button size="sm" tone="soft" onClick={downloadAll} disabled={busy === "zip"} title="Download every ID file of this guest as a .zip">{busy === "zip" ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />} Download all</Button>
          {photos.length > 1 && <Button size="sm" tone="ghost" className="text-rust" onClick={removeAll} disabled={busy === "del"}>{busy === "del" ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />} Delete all</Button>}
        </div>}
      </div>
      {links ? (
        <div className="grid grid-cols-2 gap-2">
          {links.map((p) => <IdTile key={p.publicId} p={p} now={now} onOpen={() => setFull(shots.indexOf(p))} onRemove={() => remove(p.publicId)} />)}
          <p className="col-span-2 text-[11px] text-muted">Tap a photo to see it full size. These links stop working in a few minutes.</p>
        </div>
      ) : photos.length ? (
        <ul className="text-sm">{photos.map((p, i) => <li key={i} className="flex justify-between py-0.5"><span>{sideLabel(p)}{p.format && p.format !== "jpg" ? ` (${p.format.toUpperCase()})` : ""}</span><span className="text-xs text-muted">auto-deletes in {days(p.deleteAt)} days</span></li>)}</ul>
      ) : (
        <p className="text-sm text-muted">{g.idsDeletedAt ? `Photos were deleted on ${new Date(g.idsDeletedAt).toLocaleDateString("en-IN")} as planned. The written details stay.` : "No ID photos yet."}</p>
      )}
      {full !== null && shots.length > 0 && <IdLightbox items={shots} start={Math.max(0, full)} onClose={() => setFull(null)} />}
      {s.can("guests") && <>
        <div className="mt-3 flex flex-wrap gap-2">
          {sides.map((side) => (
            <label key={side} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-mist px-3 py-1.5 text-xs font-semibold capitalize text-teal">
              {busy === side ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />} {side === "front" && both ? "Front & back" : side}
              <input type="file" accept={ID_ACCEPT} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f, side); e.target.value = ""; }} />
            </label>
          ))}
        </div>
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs"><input type="checkbox" className="size-4 accent-teal" checked={both} onChange={(e) => setBoth(e.target.checked)} /> Front and back of the ID are in one image</label>
      </>}
      <p className="mt-2 text-[11px] text-muted">Kept privately for {s.me.access.idDays} days, then deleted automatically.</p>
    </Card>
  );
}

/** The guest list's "View IDs": every ID of the chosen guests on one sheet. */
function BulkIdView({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const s = useStore();
  const [guests, setGuests] = useState<{ id: string; name: string; photos: IdLink[] }[] | null>(null);
  const [full, setFull] = useState<number | null>(null);
  const [now] = useState(() => Date.now());
  useEffect(() => {
    let live = true;
    api("ids/links-many", { body: { guestIds: ids } }).then((r) => { if (live) setGuests(r.guests); }).catch((e) => { s.toast((e as Error).message, "bad"); onClose(); });
    return () => { live = false; };
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps -- load once per selection
  const shots = (guests ?? []).flatMap((g) => g.photos.filter(isPhoto).map((p) => ({ ...p, who: g.name })));
  return (
    <Sheet open onClose={onClose} title={`IDs of ${ids.length} guest${ids.length === 1 ? "" : "s"}`} wide>
      {!guests ? <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Loading…</p> : (
        <div className="space-y-4">
          {guests.map((g) => (
            <div key={g.id}>
              <a href={`#guest/${g.id}`} onClick={onClose} className="mb-1.5 block font-semibold hover:underline">{g.name}</a>
              {g.photos.length ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {g.photos.map((p) => <IdTile key={p.publicId} p={p} now={now} onOpen={() => setFull(shots.findIndex((x) => x.publicId === p.publicId))} />)}
                </div>
              ) : <p className="text-sm text-muted">No ID files.</p>}
            </div>
          ))}
          <p className="text-[11px] text-muted">Tap a photo to see it full size. These links stop working in a few minutes.</p>
        </div>
      )}
      {full !== null && full >= 0 && <IdLightbox items={shots} start={full} onClose={() => setFull(null)} />}
    </Sheet>
  );
}

export function GuestDetail({ id }: { id: string }) {
  const s = useStore();
  const g = s.byId.get(id);
  const [edit, setEdit] = useState(false);
  if (!g) return <Empty title="Guest not found" action={<Button onClick={() => go("guests")}>All guests</Button>} />;
  const stays = s.of("booking").filter((b) => b.guestId === g.id || b.guestIds?.includes(g.id)).sort((a, b) => b.start.localeCompare(a.start));
  const del = async () => { if (!confirm(`Delete ${g.name} and their ID photos? Their bookings stay.`)) return; try { await s.remove(g.id); go("guests"); } catch (e) { s.toast((e as Error).message, "bad"); } };
  return (
    <div>
      <button onClick={() => history.length > 1 ? history.back() : go("guests")} className="mb-3 flex items-center gap-1 text-sm text-muted"><ArrowLeft className="size-4" /> Back</button>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl">{g.name}</h1>
          <div className="mt-1 flex flex-wrap gap-1.5"><NeedsDetails g={g} />{flagBadge(g)}{g.rating ? <Badge tone="warn">{"★".repeat(g.rating)}</Badge> : null}<Badge>{stays.length} stay{stays.length === 1 ? "" : "s"}</Badge></div>
        </div>
        <div className="flex gap-2">
          {g.phone && <a href={waLink(g.phone, `Hi ${String(g.name).split(" ")[0]}!`)} target="_blank" rel="noreferrer"><Button tone="soft"><MessageCircle className="size-4" /> Chat</Button></a>}
          <Button tone="soft" onClick={() => setEdit(true)}><Pencil className="size-4" /> Edit</Button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-semibold">Details</h2>
          <dl className="grid grid-cols-[110px_1fr] gap-y-1 text-sm">
            {[["Phone", [g.phone, g.phone2].filter(Boolean).join(", ")], ["Email", g.email], ["Address", g.address], ["City", g.city], ["Nationality", g.nationality], ["Gender / age", [g.gender, g.age].filter(Boolean).join(", ")], ["ID", g.idType ? `${g.idType} ${s.can("ids") ? g.idNumber || g.idMasked : g.idMasked}` : ""],
              ...(isForeign(g) ? [["Passport", g.passport], ["Visa", [g.visaType, g.visa, g.visaExpiry && `till ${fmtDay(g.visaExpiry, true)}`].filter(Boolean).join(" · ")]] : [])]
              .filter(([, v]) => v).map(([k, v]) => <Fragment key={String(k)}><dt className="text-muted">{k}</dt><dd className="whitespace-pre-line">{v}</dd></Fragment>)}
          </dl>
          {g.notes && <p className="mt-3 whitespace-pre-line rounded-xl bg-sand p-3 text-sm">{g.notes}</p>}
          {!s.has("guestFlags") && <div className="mt-3 text-xs text-muted">Flags & ratings <Locked feature="guestFlags" compact /></div>}
        </Card>
        <IdPhotos g={g} />
        <div className="md:col-span-2">
          <h2 className="mb-2 font-semibold">Stays</h2>
          {stays.length ? <div className="overflow-hidden rounded-2xl border border-line bg-white">{stays.map((b) => <BookingRow key={b.id} b={b} />)}</div> : <p className="text-sm text-muted">No stays linked.</p>}
        </div>
      </div>
      {s.can("owner") && <Button tone="danger" size="sm" className="mt-6" onClick={del}><Trash2 className="size-3.5" /> Delete guest</Button>}
      {edit && <GuestEditor guest={g} onClose={() => setEdit(false)} />}
    </div>
  );
}

const Err = ({ m }: { m?: string }) => (m ? <span className="text-rust">{m}</span> : null);

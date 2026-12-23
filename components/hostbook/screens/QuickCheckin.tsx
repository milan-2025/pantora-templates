"use client";
/**
 * Quick check-in: a name, a phone number, photos of the IDs, save. All of it is optional, the IDs too. Names and ID
 * numbers are read off the photos on this device (components/hostbook/readId.ts); what's missing can be added later.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, CheckCircle2, FileText, Images, Loader2, Plus, ScanLine, Trash2 } from "lucide-react";
import { ID_TYPES } from "@/lib/hostbook/features";
import { ID_RULES, addDays, checkId, checkPhone, isDay, isIndian, istDay, overlaps, type Rec } from "@/lib/hostbook/core";
import { matchGuest, quickBookings, quickName, realName, sameName, stillNeeds, type IdRead } from "@/lib/hostbook/quick";
import { ID_ACCEPT, api, fileKind, uploadSigned } from "../api";
import { closeReader, readIdOrStop, warmReader } from "../readId";
import { useLookups, useStore } from "../store";
import { Badge, Button, Field, Input, Select, Sheet, cx, fmtDay } from "../ui";

type Shot = { key: string; file: File; url: string; side: "front" | "back" };
/** One guest. `shots` is empty for a guest added without an ID. */
type Row = {
  key: string; shots: Shot[]; state: "waiting" | "reading" | "done"; found: boolean; back: boolean;
  name: string; nameTyped: boolean; idType: string; idNumber: string; nationality: string; gender: string; age: number; passportExpiry: string;
  /** The name on the ID, to point out when it isn't the name the host typed. */
  idName: string;
  /** The host said this isn't the guest already on file. */
  notThem: boolean;
};
const MAX_GUESTS = 12;
const isPhoto = (f: File) => fileKind(f) === "image";
const plain = (s: string) => s.replace(/\s/g, "").toUpperCase();
let made = 0;
const newKey = () => `q${++made}`;
const blankRow = (): Row => ({ key: newKey(), shots: [], state: "done", found: false, back: false, name: "", nameTyped: false, idType: "Aadhaar", idNumber: "", nationality: "", gender: "", age: 0, passportExpiry: "", idName: "", notThem: false });
/** Something was entered for this guest. */
const filled = (r: Row) => Boolean(r.shots.length || r.name.trim() || r.idNumber.trim());

/** Puts what was read into its row. The back of a card joins its front, whichever was picked first. */
function place(rows: Row[], key: string, r: IdRead | null): Row[] {
  const at = rows.findIndex((x) => x.key === key);
  if (at < 0) return rows;
  const old = rows[at];
  // Anything the host typed while the photo was being read stays.
  const row: Row = {
    ...old, state: "done", found: Boolean(r && (r.name || r.idNumber)), back: Boolean(r?.back), name: old.name || r?.name || "",
    ...(r && !old.idNumber ? { idType: r.idType || old.idType, idNumber: r.idNumber, nationality: r.nationality || (r.idType && r.idType !== "Passport" ? "Indian" : old.nationality), passportExpiry: r.passportExpiry } : {}),
    gender: r?.gender ?? "", age: r?.age ?? 0, idName: r?.name ?? "",
  };
  const single = (x: Row) => x.key !== key && x.shots.length === 1 && x.state === "done";
  const before = rows[at - 1];
  const twin = (row.idNumber ? rows.find((x) => single(x) && plain(x.idNumber) === plain(row.idNumber) && x.back !== row.back) : undefined)
    ?? (row.back && before && single(before) && !before.back && before.idType === "Aadhaar" && (!before.idNumber || !row.idNumber) ? before : undefined);
  if (row.shots.length !== 1 || !twin) return rows.map((x) => (x.key === key ? row : x));
  const [front, back] = row.back ? [twin, row] : [row, twin];
  const named = twin.nameTyped ? twin : front;
  const joined: Row = { ...front, key: twin.key, name: named.name, nameTyped: named.nameTyped, idNumber: front.idNumber || back.idNumber, shots: [{ ...front.shots[0], side: "front" }, { ...back.shots[0], side: "back" }] };
  // A guest the host had already named stays, without the photo that turned out to be someone else's.
  const stays = row.nameTyped && named !== row;
  return rows.flatMap((x) => (x.key === twin.key ? [joined] : x.key !== key ? [x] : stays ? [{ ...old, shots: [], state: "done" as const }] : []));
}

export function QuickCheckin({ bookingId, onClose, onSaved }: { bookingId?: string; onClose: () => void; onSaved: (bookingId: string) => void }) {
  const s = useStore();
  const { listings, listingName, guestName } = useLookups();
  const today = istDay();
  const guests = s.of("guest");
  const { list, suggested } = useMemo(() => quickBookings(s.of("booking"), (id) => s.byId.get(id), today), [s, today]);
  const [rows, setRows] = useState<Row[]>(() => [blankRow()]);
  const [phone, setPhone] = useState(""), [phoneLeft, setPhoneLeft] = useState(false);
  const [picked, setPicked] = useState<string>(() => bookingId ?? suggested?.id ?? "");
  /** Check-in day of a new booking: today, or earlier for a stay that wasn't written down at the time. */
  const [from, setFrom] = useState(today);
  const [nights, setNights] = useState("1");
  const [skipping, setSkipping] = useState(false);
  const [busy, setBusy] = useState("");
  const [listingId, setListingId] = useState(() => (listings.find((l) => !s.of("booking").some((b) => b.listingId === l.id && b.status !== "cancelled" && b.start <= today && b.end > today)) ?? listings[0])?.id ?? "");

  /* ----- reading, one photo at a time ----- */
  const queue = useRef<{ key: string; file: File }[]>([]);
  const running = useRef(false), stop = useRef(false), open = useRef(true);
  const urls = useRef<string[]>([]);
  // What has already been saved, so trying again after a lost connection doesn't add anyone twice.
  const saved = useRef(new Map<string, { guestId: string; shots: Set<string> }>());
  useEffect(() => {
    open.current = true; stop.current = false;
    const made = urls.current;
    warmReader().catch(() => null);
    return () => { open.current = false; stop.current = true; queue.current = []; closeReader(); made.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);
  const run = async () => {
    if (running.current) return;
    running.current = true;
    while (queue.current.length && !stop.current) {
      const next = queue.current.shift()!;
      setRows((rs) => rs.map((x) => (x.key === next.key ? { ...x, state: "reading" } : x)));
      // Skipping closes the reader mid-photo, so this also stops waiting when that happens.
      const r = await readIdOrStop(next.file, () => stop.current);
      if (!open.current) break;
      if (!stop.current) setRows((rs) => place(rs, next.key, r));
    }
    running.current = false;
  };
  const skip = () => {
    stop.current = true; queue.current = []; closeReader(); setSkipping(true);
    setRows((rs) => rs.map((x) => (x.state === "done" ? x : { ...x, state: "done" })));
  };
  /** One photo for each guest: guests without one first (or only the guest `key`), then new guests. */
  const add = (files: FileList | null, key?: string) => {
    const waiting = rows.filter((r) => !r.shots.length && (!key || r.key === key));
    const room = waiting.length + (key ? 0 : MAX_GUESTS - rows.length);
    const chosen = [...(files ?? [])];
    if (chosen.length > room) s.toast(`Up to ${MAX_GUESTS} guests at a time`, "bad");
    const fresh = chosen.slice(0, room).map((file, i): Row => {
      const url = isPhoto(file) ? URL.createObjectURL(file) : "";
      if (url) urls.current.push(url);
      return { ...(waiting[i] ?? blankRow()), shots: [{ key: newKey(), file, url, side: "front" }], state: skipping || !isPhoto(file) ? "done" : "waiting" };
    });
    setRows((rs) => [...rs.map((x) => { const f = fresh.find((r) => r.key === x.key); return f ? { ...x, shots: f.shots, state: f.state } : x; }), ...fresh.slice(waiting.length)]);
    if (!skipping) { queue.current.push(...fresh.filter((r) => r.state === "waiting").map((r) => ({ key: r.key, file: r.shots[0].file }))); void run(); }
  };
  const addBack = (key: string, file: File | undefined) => {
    if (!file) return;
    const url = isPhoto(file) ? URL.createObjectURL(file) : "";
    if (url) urls.current.push(url);
    setRows((rs) => rs.map((x) => (x.key === key ? { ...x, shots: [...x.shots.filter((p) => p.side !== "back"), { key: newKey(), file, url, side: "back" }] } : x)));
  };
  /** The back of a card that was taken for another guest. */
  const isBackOf = (i: number) => setRows((rs) => rs.flatMap((x, j) => (j === i ? [] : j === i - 1 ? [{ ...x, idNumber: x.idNumber || rs[i].idNumber, shots: [...x.shots, { ...rs[i].shots[0], side: "back" as const }] }] : [x])));
  const drop = (key: string) => { queue.current = queue.current.filter((q) => q.key !== key); setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== key) : [blankRow()])); };
  const edit = (key: string, v: Partial<Row>) => setRows((rs) => rs.map((x) => (x.key === key ? { ...x, ...v } : x)));

  /* ----- who and where ----- */
  const booking = picked ? s.byId.get(picked) ?? null : null;
  const options = booking && !list.some((b) => b.id === booking.id) ? [booking, ...list] : list;
  const reading = rows.some((r) => r.state !== "done");
  const start = isDay(from) ? from : today;
  const end = addDays(start, Math.max(1, Math.min(365, Math.round(Number(nights)) || 1)));
  const clash = !picked && s.of("booking").find((b) => b.listingId === listingId && b.status !== "cancelled" && overlaps({ start, end }, b as never));
  const onStay: string[] = booking ? (booking.guestIds?.length ? booking.guestIds : booking.guestId ? [booking.guestId] : []) : [];
  const main = rows[0];
  const matches = new Map<string, Rec>();
  const taken = new Set<string>();
  // Rows with a name choose first, so a blank first row doesn't take the guest that a later ID clearly belongs to.
  for (const r of [...rows].sort((a, b) => Number(!a.name) - Number(!b.name))) {
    if (r.notThem) continue;
    // Nothing entered for the main guest: that's still the person the booking is under.
    const lead = r === main && !filled(r) && !taken.has(booking?.guestId) ? s.byId.get(booking?.guestId) : undefined;
    const g = lead ?? matchGuest({ name: r.name, idNumber: r.idNumber, phone }, guests, booking, r === main, taken);
    if (g) { matches.set(r.key, g); taken.add(g.id); }
  }
  const fallback = (i: number, r: Row) => realName(matches.get(r.key)?.name) || (i === 0 && !matches.get(r.key) && !booking?.guestId ? realName(booking?.guestName) : "") || quickName(i, booking ? today : start);
  const idError = (r: Row) => (r.idNumber.trim() ? checkId(r.idType, r.idNumber, { indian: isIndian(r.nationality) }).error : undefined);
  const phoneError = checkPhone(phone).error;

  const save = async () => {
    if (phoneError) { setPhoneLeft(true); return s.toast(phoneError, "bad"); }
    const wrong = rows.findIndex((r) => idError(r));
    if (wrong >= 0) return s.toast(`Guest ${wrong + 1}: ${idError(rows[wrong])}`, "bad");
    if (!picked && !listingId) return s.toast("Pick a listing", "bad");
    if (!picked && start > today) return s.toast("Check-in can be today or earlier. For a later date, add a booking.", "bad");
    if (reading) skip();
    // An untouched first guest is only saved when the stay has nobody yet.
    const todo = rows.filter((r) => r !== main || filled(r) || phone.trim() || !onStay.length);
    if (!todo.length && booking) { s.toast("Nothing new to save"); return onSaved(booking.id); }
    const people: Rec[] = [];
    try {
      for (const [n, r] of todo.entries()) {
        const i = rows.indexOf(r);
        setBusy(todo.length > 1 ? `Saving ${n + 1} of ${todo.length}…` : "Saving…");
        const match = matches.get(r.key);
        const before = saved.current.get(r.key);
        const typed = r.name.trim();
        // A name on file is only replaced by one the host typed, or a fuller one from the ID ("Ravi" → "Ravi Kumar").
        const keep = realName(match?.name) && !r.nameTyped && typed.split(/\s+/).length <= String(match!.name).trim().split(/\s+/).length;
        const name = typed && !keep ? typed : fallback(i, r);
        const id = r.idNumber.trim();
        const data: Record<string, unknown> = {
          name, ...(i === 0 && phone.trim() ? { phone } : {}),
          ...(id ? { idType: r.idType, idNumber: id } : r.found && !match?.idMasked ? { idType: r.idType } : {}),
          ...(r.nationality ? { nationality: r.nationality } : {}), ...(r.gender ? { gender: r.gender } : {}), ...(r.age ? { age: r.age } : {}),
          ...(id && r.idType === "Passport" && !isIndian(r.nationality) ? { passport: id, ...(r.passportExpiry ? { passportExpiry: r.passportExpiry } : {}) } : {}),
          needsDetails: stillNeeds({ name, idNumber: id, idMasked: match?.idMasked }),
        };
        let g = await s.save("guest", data, before?.guestId ?? match?.id);
        const mark = before ?? { guestId: g.id, shots: new Set<string>() };
        saved.current.set(r.key, mark);
        for (const p of r.shots) {
          if (mark.shots.has(p.key)) continue;
          const kind = fileKind(p.file);
          const sig = await api("ids/sign", { body: { guestId: g.id, kind } });
          await uploadSigned(sig, p.file);
          g = (await api("ids/add", { body: { guestId: g.id, publicId: sig.publicId, side: p.side, format: kind === "image" ? "jpg" : kind } })).item;
          s.put(g);
          mark.shots.add(p.key);
        }
        people.push(g);
      }
      setBusy("Saving…");
      const guestIds = [...new Set([...onStay, ...people.map((g) => g.id)])];
      const lead = people.find((g) => g.id === booking?.guestId) ?? (booking?.guestId ? null : people[0]);
      const kids = Number(booking?.children) || 0;
      const b = await s.save("booking", {
        ...(booking ? {} : { listingId, start, end, source: "Walk-in", status: "confirmed" }),
        guestIds, ...(lead ? { guestId: lead.id, guestName: lead.name } : {}),
        ...(phone.trim() && !booking?.phone ? { phone } : {}),
        ...(!booking || (Number(booking.adults) || 1) + kids < guestIds.length ? { adults: Math.max(1, guestIds.length - kids) } : {}),
        // Checked in person with nothing missing, so there's nothing left to review. A guest's own form is left for the host.
        ...(!booking?.checkinStatus && !people.some((g) => g.needsDetails) ? { checkinStatus: "approved" } : {}),
      }, booking?.id);
      s.toast(`${people.length === 1 ? "Guest" : `${people.length} guests`} checked in`);
      onSaved(b.id);
    } catch (e) { s.toast(e instanceof TypeError ? "The photo didn't upload. Check your internet and tap Save again." : (e as Error).message, "bad"); } finally { if (open.current) setBusy(""); }
  };
  const close = () => { if (!busy && (!(phone.trim() || rows.length > 1 || filled(main)) || confirm("Close without saving?"))) onClose(); };

  const photos = rows.some((r) => r.shots.length);
  const pick = "flex flex-1 cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-dashed border-teal/40 bg-mist/60 px-3 text-center text-sm font-semibold text-teal focus-within:ring-2 focus-within:ring-teal/30";
  const stay = (b: Rec) => `${guestName(b)} · ${listings.length > 1 ? `${listingName(b.listingId)} · ` : ""}${b.end <= today ? `stayed ${fmtDay(b.start)} → ${fmtDay(b.end)}` : b.start === today ? "arriving today" : b.start > today ? "arriving tomorrow" : `here since ${fmtDay(b.start)}`}`;
  return (
    <Sheet open onClose={close} title="Quick check-in" footer={<>
      <Button tone="ghost" onClick={close} disabled={Boolean(busy)}>Cancel</Button>
      <Button onClick={save} disabled={Boolean(busy)}>{busy ? <><Loader2 className="size-4 animate-spin" /> {busy}</> : reading ? "Skip reading and save" : "Save"}</Button>
    </>}>
      <fieldset disabled={Boolean(busy)} className="min-w-0 space-y-4">
        <div className="flex gap-2">
          <label className={cx(pick, photos ? "py-3" : "py-5")}><Camera className="size-6" /> {photos ? "Next ID photo" : "Take ID photo"}
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          </label>
          <label className={cx(pick, photos ? "py-3" : "py-5")}><Images className="size-6" /> {photos ? "Upload more" : "Upload IDs"}
            <input type="file" accept={ID_ACCEPT} multiple className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          </label>
        </div>
        {!photos && <p className="-mt-2 text-xs text-muted">Everything here is optional. ID photos fill in the details for you: one for each guest, all together if you like.</p>}

        {reading && (
          <div className="flex items-center gap-2 rounded-xl bg-mist px-3 py-2 text-sm text-teal" role="status">
            <ScanLine className="size-4 shrink-0 animate-pulse" /><span className="flex-1">Reading {rows.length > 1 ? "IDs" : "the ID"} on this device. The first time takes longer.</span>
            <button type="button" onClick={skip} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-semibold">Skip</button>
          </div>
        )}

        {bookingId && booking ? <p className="text-sm text-muted">Saving to <b className="text-ink">{guestName(booking)}</b>, {listingName(booking.listingId)} · {fmtDay(booking.start)} → {fmtDay(booking.end)}</p> : <>
          <Field label="Save to">
            <Select value={picked} onChange={(e) => setPicked(e.target.value)} options={[...options.map((b) => ({ value: b.id, label: stay(b) })), { value: "", label: "New booking (today or a past date)" }]} />
          </Field>
          {!picked && <div className="grid grid-cols-2 gap-2">
            {listings.length > 1 && <Field label="Listing" className="col-span-2"><Select value={listingId} onChange={(e) => setListingId(e.target.value)} options={listings.map((l) => ({ value: l.id, label: l.name }))} /></Field>}
            <Field label="Check-in date" hint={start < today ? "Past stay" : undefined}><Input type="date" max={today} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
            <Field label="Nights" hint={`${end <= today ? "Left" : "Leaves"} ${fmtDay(end)}`}><Input type="number" min={1} max={365} inputMode="numeric" value={nights} onChange={(e) => setNights(e.target.value)} /></Field>
          </div>}
          {clash && <p className="rounded-xl bg-sun/20 px-3 py-2 text-xs text-[#8a5a10]">{listingName(listingId)} is already {clash.status === "blocked" ? "blocked" : `booked for ${guestName(clash)}`} ({fmtDay(clash.start)} → {fmtDay(clash.end)}).{clash.status !== "blocked" && <button type="button" className="ml-1 py-1 font-semibold underline" onClick={() => setPicked(clash.id)}>Add to that booking</button>}</p>}
        </>}

        {rows.map((r, i) => {
          const match = matches.get(r.key);
          const err = idError(r);
          const canJoin = i > 0 && r.shots.length === 1 && rows[i - 1].shots.length === 1;
          return (
            <div key={r.key} className="rounded-2xl border border-line bg-white p-3">
              <div className="mb-2 flex items-center gap-2">
                {r.shots.map((p) => p.url
                  // eslint-disable-next-line @next/next/no-img-element -- a photo still on this device
                  ? <img key={p.key} src={p.url} alt={`ID ${p.side} of guest ${i + 1}`} className="h-12 w-16 rounded-lg bg-sand object-cover" />
                  : <span key={p.key} className="grid h-12 w-16 place-items-center rounded-lg bg-sand text-teal"><FileText className="size-5" /></span>)}
                <div className="min-w-0 flex-1 text-sm">
                  <b>{i === 0 ? "Main guest" : `Guest ${i + 1}`}</b>
                  <p className="flex items-center gap-1 text-xs text-muted">
                    {r.state === "reading" ? <><Loader2 className="size-3 animate-spin" /> Reading…</> : r.state === "waiting" ? "Waiting to be read" : r.found ? <><CheckCircle2 className="size-3 text-leaf" /> Read from ID, please check</> : r.shots.length ? "Fill in now, or add later" : "No ID photo (optional)"}
                  </p>
                </div>
                {(rows.length > 1 || filled(r)) && <button type="button" onClick={() => drop(r.key)} className="p-2 text-rust" aria-label={rows.length > 1 ? `Remove guest ${i + 1}` : "Clear this guest"}><Trash2 className="size-4" /></button>}
              </div>
              {match && (
                <div className={cx("mb-2 flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs", match.flag === "blocked" ? "bg-rust/10 text-rust" : "bg-mist text-teal")}>
                  <span className="flex-1">{match.flag === "blocked" ? "On your do-not-host list: " : "Adds to guest: "}<b>{match.name}</b></span>
                  <button type="button" className="py-1 font-semibold underline" onClick={() => edit(r.key, { notThem: true })}>Someone else</button>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Field label="Name" className="col-span-2" hint={r.nameTyped && r.idName && !sameName(r.name, r.idName) ? <span className="text-rust">The ID says {r.idName}.</span> : undefined}><Input value={r.name} placeholder={fallback(i, r)} autoComplete="off" onChange={(e) => edit(r.key, { name: e.target.value, nameTyped: Boolean(e.target.value.trim()) })} /></Field>
                {i === 0 && <Field label="Phone" className="col-span-2" hint={phoneLeft && phoneError ? <span className="text-rust">{phoneError}</span> : undefined}><Input value={phone} onChange={(e) => setPhone(e.target.value)} onBlur={() => setPhoneLeft(true)} inputMode="tel" autoComplete="off" placeholder="98765 43210" /></Field>}
                <Field label="ID type"><Select value={r.idType} onChange={(e) => edit(r.key, { idType: e.target.value })} options={ID_TYPES} /></Field>
                <Field label="ID number" hint={err ? <span className="text-rust">{err}</span> : undefined}><Input value={r.idNumber} placeholder={match?.idMasked || ID_RULES[r.idType]?.example} onChange={(e) => edit(r.key, { idNumber: e.target.value })} inputMode={r.idType === "Aadhaar" ? "numeric" : undefined} autoCapitalize="characters" /></Field>
                {r.idType === "Passport" && <Field label="Nationality" className="col-span-2" hint={!isIndian(r.nationality) ? "Foreign guest: Form C is due within 24 hours of arrival." : undefined}><Input value={r.nationality} placeholder="Indian" onChange={(e) => edit(r.key, { nationality: e.target.value })} /></Field>}
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-teal">
                <label className="cursor-pointer py-1">{!r.shots.length ? "Add ID photo" : r.shots.some((p) => p.side === "back") ? "Change back photo" : "Add back photo"}
                  <input type="file" accept={ID_ACCEPT} className="sr-only" onChange={(e) => { if (r.shots.length) addBack(r.key, e.target.files?.[0]); else add(e.target.files, r.key); e.target.value = ""; }} />
                </label>
                {canJoin && !r.name && r.state === "done" && <button type="button" className="py-1" onClick={() => isBackOf(i)}>This is the back of the ID above</button>}
              </div>
            </div>
          );
        })}
        {rows.length < MAX_GUESTS && <Button tone="soft" onClick={() => setRows((rs) => [...rs, blankRow()])}><Plus className="size-4" /> Add another guest</Button>}
      </fieldset>
    </Sheet>
  );
}

/** "Add details" on a guest saved in a hurry. */
export const NeedsDetails = ({ g }: { g: Rec }) => (g.needsDetails ? <Badge tone="warn">Add details</Badge> : null);

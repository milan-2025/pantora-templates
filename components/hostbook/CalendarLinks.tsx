"use client";
/**
 * "Send your dates out": the listing's own calendar links, to paste into Airbnb, Booking.com and other sites, with the
 * steps for each. Shown in the listing editor's Calendar sync tab, to the owner. Links come from calendarLinks in server.ts.
 */
import { useEffect, useState } from "react";
import { AlertTriangle, Copy } from "lucide-react";
import { api } from "./api";
import { useStore } from "./store";
import { ago } from "./SyncButton";
import { Button } from "./ui";

type Link = { source: string; url: string; readAt: number | null };
type Links = { on: boolean; all: Link | null; own: Link[] };

/** Menu names checked in December 2026: Airbnb, Agoda and Vrbo on their own help pages; Booking.com's page couldn't be opened, so its steps come from hosting guides. */
const STEPS: { site: string; every: string; steps: string[]; note?: string }[] = [
  { site: "Airbnb", every: "about every 3 hours", steps: ["On a computer, open Calendar and pick the listing.", "Click Availability. Under Connect calendars, click Connect to another website.", "Paste the link, name it HostBook, and click Add calendar.", "Do the same for every Airbnb listing of this place."], note: "In a hurry? The same screen has Refresh Calendar." },
  { site: "Booking.com", every: "about every 2 hours", steps: ["On a computer, sign in to the extranet and open Rates & Availability, then Sync calendars (it can also be under Calendar & Pricing).", "Next to the right unit, click Add calendar connection.", "Paste the link, name it HostBook, and finish."], note: "Booking.com offers this only when each room type has one unit." },
  { site: "Agoda", every: "a few times a day", steps: ["In the Partner Portal, open Calendar, then Calendar connections.", "Paste the link in Other website link, name it HostBook, and click Import."], note: "Works only for a room type with one room." },
  { site: "Vrbo", every: "about every 30 minutes", steps: ["Open Calendar, then Settings, then Availability.", "Under Calendar sync, pick Connect calendars, then Manage imported calendars, then Import a calendar.", "Paste the link and name it HostBook."] },
  { site: "MakeMyTrip and Goibibo", every: "", steps: ["We found no official page saying they take calendar links. If your host account shows a calendar sync or iCal option, paste the link there.", "If it doesn't, close the dates there by hand."] },
];

export function CalendarLinks({ listingId }: { listingId: string }) {
  const s = useStore();
  const [links, setLinks] = useState<Links | null>(null);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    api<Links>("calendar/links", { body: { listingId } }).then((r) => { if (live) setLinks(r); }).catch((e) => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [listingId]);

  const act = async (action: "new" | "on" | "off", ask = "") => {
    if (ask && !confirm(ask)) return;
    setBusy(true);
    try { setLinks(await api<Links>("calendar/links", { body: { listingId, action } })); }
    catch (e) { s.toast((e as Error).message, "bad"); } finally { setBusy(false); }
  };
  const copy = async (url: string, where: string) => {
    try { await navigator.clipboard.writeText(url); s.toast(`Copied. Paste it into ${where}`); } catch { s.toast("Couldn't copy. Press and hold the link to copy it.", "bad"); }
  };
  const row = (l: Link, title: string, where: string) => (
    <div key={l.url} className="mb-2 rounded-2xl border border-line bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><b className="text-sm">{title}</b><p className="text-xs text-muted">{l.readAt ? `Last read ${ago(l.readAt)}` : "Not read by a site yet"}</p></div>
        <Button size="sm" onClick={() => copy(l.url, where)}><Copy className="size-3.5" /> Copy link</Button>
      </div>
      <p className="mt-2 select-all break-all rounded-lg bg-mist px-2 py-1.5 text-xs">{l.url}</p>
    </div>
  );

  if (error) return <p className="text-sm text-rust">{error}</p>;
  if (!links) return <p className="text-sm text-muted">Getting your links…</p>;
  if (!links.on || !links.all) return <div><p className="mb-2 text-sm text-muted">Links are turned off, so other sites can&apos;t read this listing&apos;s dates.</p><Button size="sm" tone="soft" disabled={busy} onClick={() => act("on")}>Turn on</Button></div>;
  const names = [...new Set(links.own.map((l) => l.source))];
  return (
    <div>
      <p className="mb-3 text-sm text-muted">Paste these links into your booking sites. Dates you book or block in HostBook then close there too, and open again when you cancel. A booking on one site also closes the others.</p>
      {row(links.all, names.length ? `For Airbnb and any site not listed below` : "For Airbnb and every other site", "Airbnb, or another site")}
      {links.own.map((l, i) => row(l, `Only for ${l.source}${names.length < links.own.length ? ` (calendar ${i + 1})` : ""}`, l.source))}
      {links.own.length > 0 && <p className="mb-3 text-xs text-muted">{names.join(" and ")} {names.length === 1 ? "has its" : "have their"} own link, because {names.length === 1 ? "it" : "they"} would otherwise read back dates they closed and never open them again. Don&apos;t swap the links.</p>}

      <div className="mb-3 flex items-start gap-2 rounded-xl bg-sun/20 px-3 py-2 text-xs text-[#8a5a10]">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <span>This isn&apos;t instant. Each site reads the link on its own schedule, so until it does, a second guest can still book the same night. For a stay in the next day or two, close the dates on the other sites by hand as well.</span>
      </div>

      <h4 className="mb-1 mt-4 text-sm font-semibold">Where to paste it</h4>
      {STEPS.map((x) => (
        <details key={x.site} className="mb-1.5 rounded-xl border border-line bg-white px-3 py-2">
          <summary className="cursor-pointer text-sm font-semibold">{x.site}{x.every && <span className="font-normal text-muted"> · reads it {x.every}</span>}</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{x.steps.map((t) => <li key={t}>{t}</li>)}</ol>
          {x.note && <p className="mt-2 text-xs text-muted">{x.note}</p>}
        </details>
      ))}

      <h4 className="mb-1 mt-4 text-sm font-semibold">Good to know</h4>
      <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
        <li>Add each site&apos;s own link under &ldquo;Bring bookings in&rdquo; too, so bookings made there reach HostBook and the other sites.</li>
        <li>If your listings on these sites are already linked straight to each other, remove those links once HostBook&apos;s are in. Otherwise a cancelled booking can stay closed.</li>
        <li>Block dates here, not on Airbnb. Airbnb marks its own blocks, preparation days and far-off months the same way, so those stay on that one listing.</li>
        {links.own.length > 0 && <li>Dates closed on {names.join(" or ")} go out to your other sites, even when nobody booked them: a booking and a closed date look the same in its calendar.</li>}
        <li>The links hold dates only, no guest names, phone numbers or prices. Anyone with a link can see those dates, so share it only with booking sites.</li>
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" tone="ghost" disabled={busy} onClick={() => act("new", "Make new links? The old ones stop working at once, so you'll have to paste the new ones into every site.")}>New links</Button>
        <Button size="sm" tone="ghost" disabled={busy} onClick={() => act("off", "Turn the links off? Other sites will stop getting this listing's dates. Remove the links there too.")}>Turn off</Button>
      </div>
    </div>
  );
}

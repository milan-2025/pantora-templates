"use client";
/**
 * Everything about one listing in one place (HostBook → Listings, and Website → Edit page): the basics, photos and
 * videos, details guests see, house rules, map pin, calendar sync, and the host's own running notes.
 */
import { useState } from "react";
import { Archive, MapPin, Plus, Trash2 } from "lucide-react";
import MapView from "@/components/stays/MapView";
import { BOOKING_SOURCES } from "@/lib/hostbook/features";
import { MAX_CALENDARS, type Rec } from "@/lib/hostbook/core";
import {
  MAX_HIGHLIGHTS, MAX_ROOMS, POLICY_TEXT, POLICY_YESNO, SITE_AMENITIES, cleanPolicies, cleanRooms, geoFromMapUrl, mapModeOf, validGeo,
  type MapMode, type MediaInfo, type SiteRoom,
} from "@/lib/hostbook/site";
import { useStore } from "../store";
import { Button, Field, Input, Locked, Select, Sheet, Tabs, Textarea, cx } from "../ui";
import { MediaEditor, type MediaValue } from "./MediaEditor";
import { SyncButton } from "../SyncButton";
import { CalendarLinks } from "../CalendarLinks";

const DEFAULT_CHECKLIST = ["Change bed sheets & towels", "Clean bathroom", "Sweep & mop floors", "Empty bins", "Restock toiletries", "Check for damage or lost items"];
const MAP_CFG = { tileUrl: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: "&copy; OpenStreetMap contributors", defaultLat: 22.6, defaultLng: 79, defaultZoom: 4 };

export type EditorTab = "basics" | "media" | "details" | "rules" | "location" | "sync" | "ops";
const newRoomId = () => Math.random().toString(36).slice(2, 10);

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the form mirrors a loosely typed record
type Form = Record<string, any>;

export function ListingEditor({ listing, onClose, tab: startTab = "basics" }: { listing: Rec | null; onClose: () => void; tab?: EditorTab }) {
  const s = useStore();
  const [tab, setTab] = useState<EditorTab>(startTab);
  const [f, setF] = useState<Form>(() =>
    listing
      ? {
          ...listing,
          checklist: (listing.checklist ?? []).join("\n"),
          photos: listing.photos ?? [], videos: listing.videos ?? [], media: listing.media ?? {}, rooms: cleanRooms(listing.rooms),
          highlights: listing.highlights ?? [], amenities: listing.amenities ?? [], policies: cleanPolicies(listing.policies), mapMode: mapModeOf(listing.mapMode),
        }
      : {
          name: "", checkIn: "2:00 PM", checkOut: "11:00 AM", ical: [], checklist: DEFAULT_CHECKLIST.join("\n"),
          photos: [], videos: [], media: {}, rooms: [], highlights: [], amenities: [], policies: cleanPolicies({}), mapMode: "approx",
        },
  );
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const feeds = (f.ical ?? []) as { source: string; url: string }[];
  const rooms = f.rooms as SiteRoom[];
  const geo = validGeo(f.geo) ? f.geo : null;

  const save = async () => {
    if (!String(f.name ?? "").trim()) { setTab("basics"); s.toast("Give the listing a name", "bad"); return; }
    setBusy(true);
    try {
      const n = (k: string) => Number(f[k]) || 0;
      const data: Form = {
        ...f,
        checklist: String(f.checklist ?? "").split("\n").map((x) => x.trim()).filter(Boolean),
        ical: feeds.filter((x) => x.url.trim()),
        highlights: (f.highlights as string[]).map((h) => h.trim()).filter(Boolean),
        rooms: cleanRooms(rooms),
        price: n("price"), priceWeekend: n("priceWeekend"), maxGuests: n("maxGuests"), bedrooms: n("bedrooms"), beds: n("beds"), bathrooms: n("bathrooms"),
        geo: geo ? { lat: geo.lat, lng: geo.lng } : null,
      };
      if (!s.has("videos")) delete data.videos; // locked on this plan: leave any saved ones alone
      // Drop captions of photos that were removed, so the record stays small.
      const keep = new Set([...(data.photos as string[]), ...((data.videos as string[] | undefined) ?? f.videos)]);
      data.media = Object.fromEntries(Object.entries(f.media as MediaInfo).filter(([u]) => keep.has(u)));
      await s.save("listing", data, listing?.id);
      s.toast(listing ? "Listing saved" : "Listing added"); onClose();
    } catch (e) { s.toast((e as Error).message, "bad"); } finally { setBusy(false); }
  };
  const archive = async () => { if (!listing || !confirm(`Archive ${listing.name}? It stays in your reports but frees a listing slot.`)) return; try { await s.save("listing", { archived: true }, listing.id); onClose(); } catch (e) { s.toast((e as Error).message, "bad"); } };

  const media: MediaValue = { photos: f.photos, videos: f.videos, media: f.media };
  const tabs: { value: EditorTab; label: string }[] = [
    { value: "basics", label: "Basics" },
    { value: "media", label: `Photos & videos${f.photos.length ? ` (${f.photos.length + f.videos.length})` : ""}` },
    { value: "details", label: "Details" },
    { value: "rules", label: "House rules" },
    { value: "location", label: "Location" },
    { value: "sync", label: "Calendar sync" },
    { value: "ops", label: "Guest info & running" },
  ];

  return (
    <Sheet wide open onClose={onClose} title={listing ? String(listing.name) : "New listing"} footer={<>{listing && <Button tone="danger" onClick={archive}><Archive className="size-4" /> Archive</Button>}<Button tone="ghost" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button></>}>
      <Tabs value={tab} onChange={setTab} tabs={tabs} />

      {tab === "basics" && (
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Name" className="md:col-span-2"><Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. 2BHK Sector 20, Panchkula" /></Field>
          <Field label="One line for guests" className="md:col-span-2" hint="Shown under the name on your website."><Input value={f.headline ?? ""} maxLength={200} onChange={(e) => set("headline", e.target.value)} placeholder="e.g. Sunny 2BHK with a hill view, 5 min from the lake" /></Field>
          <Field label="Description" className="md:col-span-2"><Textarea rows={6} value={f.description ?? ""} onChange={(e) => set("description", e.target.value)} placeholder="The space, the neighbourhood, what's nearby, how guests get in…" /></Field>
          <Field label="City"><Input value={f.city ?? ""} onChange={(e) => set("city", e.target.value)} /></Field>
          <Field label="Area (shown to guests)"><Input value={f.area ?? ""} onChange={(e) => set("area", e.target.value)} placeholder="e.g. Sector 20" /></Field>
          <Field label="Price per night (₹)"><Input type="number" min={0} value={f.price ?? ""} onChange={(e) => set("price", e.target.value)} /></Field>
          <Field label="Weekend price (₹, Fri & Sat nights)" hint="Empty = same as other nights."><Input type="number" min={0} value={f.priceWeekend || ""} onChange={(e) => set("priceWeekend", e.target.value)} /></Field>
          <Field label="Check-in time"><Input value={f.checkIn ?? ""} onChange={(e) => set("checkIn", e.target.value)} /></Field>
          <Field label="Check-out time"><Input value={f.checkOut ?? ""} onChange={(e) => set("checkOut", e.target.value)} /></Field>
          <Field label="Address (private: shown to guests after they check in)" className="md:col-span-2"><Textarea rows={2} value={f.address ?? ""} onChange={(e) => set("address", e.target.value)} /></Field>
          {s.can("owner") && (
            <label className="flex items-center gap-2 text-sm md:col-span-2">
              <input type="checkbox" checked={f.onSite === true} onChange={(e) => set("onSite", e.target.checked)} /> Show this listing on my booking website
            </label>
          )}
        </div>
      )}

      {tab === "media" && <MediaEditor value={media} rooms={f.roomsOn ? rooms : []} onChange={(v) => setF((x) => ({ ...x, ...v }))} />}

      {tab === "details" && (
        <div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Field label="Guests"><Input type="number" min={0} value={f.maxGuests || ""} onChange={(e) => set("maxGuests", e.target.value)} /></Field>
            <Field label="Bedrooms"><Input type="number" min={0} value={f.bedrooms || ""} onChange={(e) => set("bedrooms", e.target.value)} /></Field>
            <Field label="Beds"><Input type="number" min={0} value={f.beds || ""} onChange={(e) => set("beds", e.target.value)} /></Field>
            <Field label="Bathrooms"><Input type="number" min={0} value={f.bathrooms || ""} onChange={(e) => set("bathrooms", e.target.value)} /></Field>
            <Field label="Bed layout" className="col-span-2 md:col-span-4"><Input value={f.bedConfig ?? ""} maxLength={120} onChange={(e) => set("bedConfig", e.target.value)} placeholder="e.g. 1 king, 1 queen, 1 sofa bed" /></Field>
          </div>

          <h3 className="mb-1 mt-5 font-semibold">What makes it special</h3>
          <p className="mb-2 text-xs text-muted">Up to {MAX_HIGHLIGHTS} short points, shown near the top of the page.</p>
          <div className="grid gap-2 md:grid-cols-2">
            {Array.from({ length: Math.min(MAX_HIGHLIGHTS, (f.highlights as string[]).length + 1) }).map((_, i) => (
              <Input key={i} value={f.highlights[i] ?? ""} maxLength={80} placeholder={["e.g. Mountain view from every room", "e.g. 2 min walk to Mall Road", "e.g. Fast 100 Mbps Wi-Fi"][i] ?? ""} onChange={(e) => { const h = [...f.highlights]; h[i] = e.target.value; set("highlights", h); }} />
            ))}
          </div>

          <h3 className="mb-2 mt-5 font-semibold">Amenities</h3>
          <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-3">
            {SITE_AMENITIES.map((a) => (
              <label key={a} className="flex items-center gap-2">
                <input type="checkbox" checked={(f.amenities as string[]).includes(a)} onChange={(e) => set("amenities", e.target.checked ? [...f.amenities, a] : f.amenities.filter((x: string) => x !== a))} /> {a}
              </label>
            ))}
          </div>

          <h3 className="mb-1 mt-5 font-semibold">Rooms (optional)</h3>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.roomsOn === true} onChange={(e) => { set("roomsOn", e.target.checked); if (e.target.checked && !rooms.length) set("rooms", [{ id: newRoomId(), name: "Bedroom 1", description: "" }]); }} />
            Group my photos by room (guests can browse each room in the photo tour)
          </label>
          {f.roomsOn && (
            <div className="mt-3 space-y-2">
              {rooms.map((r, i) => (
                <div key={r.id} className="grid gap-2 rounded-2xl border border-line bg-white p-3 md:grid-cols-[1fr_2fr_auto]">
                  <Input value={r.name} maxLength={60} placeholder="Room name" onChange={(e) => set("rooms", rooms.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  <Input value={r.description} maxLength={300} placeholder="e.g. King bed, attached bathroom, balcony" onChange={(e) => set("rooms", rooms.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                  <button type="button" onClick={() => set("rooms", rooms.filter((_, j) => j !== i))} className="justify-self-end rounded-full p-2 text-rust hover:bg-rust/10" aria-label="Remove room"><Trash2 className="size-4" /></button>
                </div>
              ))}
              {rooms.length < MAX_ROOMS && <Button size="sm" tone="soft" onClick={() => set("rooms", [...rooms, { id: newRoomId(), name: "", description: "" }])}><Plus className="size-3.5" /> Room</Button>}
              <p className="text-xs text-muted">Then pick the room under each photo in Photos & videos.</p>
            </div>
          )}
        </div>
      )}

      {tab === "rules" && (
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="House rules (guests agree to these at check-in)" className="md:col-span-2"><Textarea rows={5} value={f.rules ?? ""} onChange={(e) => set("rules", e.target.value)} placeholder={"No smoking indoors\nNo parties\nQuiet hours 10 PM – 7 AM"} /></Field>
          {POLICY_YESNO.map((p) => (
            <Field key={p.key} label={p.label}>
              <Select value={f.policies[p.key]} onChange={(e) => set("policies", { ...f.policies, [p.key]: e.target.value })} options={[{ value: "", label: "Don't say" }, { value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
            </Field>
          ))}
          {POLICY_TEXT.map((p) => (
            <Field key={p.key} label={p.label} className={p.key === "idRequired" ? "md:col-span-2" : ""}>
              <Input value={f.policies[p.key]} maxLength={120} placeholder={p.placeholder} onChange={(e) => set("policies", { ...f.policies, [p.key]: e.target.value })} />
            </Field>
          ))}
        </div>
      )}

      {tab === "location" && (
        <div>
          <Field label="Google Maps link (for you and checked-in guests)"><Input value={f.mapUrl ?? ""} onChange={(e) => set("mapUrl", e.target.value)} placeholder="https://maps.google.com/…" /></Field>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold">Pin on the map</p>
            <Button size="sm" tone="soft" type="button" onClick={() => { const g = geoFromMapUrl(f.mapUrl); if (g) set("geo", g); else s.toast("Couldn't read a spot from that link. Open it in Google Maps, copy the long link from the address bar, or tap the map.", "bad"); }}>
              <MapPin className="size-3.5" /> Use my Google Maps link
            </Button>
            {geo && <Button size="sm" tone="ghost" type="button" onClick={() => set("geo", null)}>Remove pin</Button>}
          </div>
          <p className="mb-2 mt-1 text-xs text-muted">Tap the map or drag the pin to your door. Zoom in for accuracy.</p>
          <MapView points={[]} cfg={MAP_CFG} mode="admin" className="h-[320px] bg-white" picker={{ lat: geo?.lat ?? null, lng: geo?.lng ?? null, onChange: (lat, lng) => set("geo", { lat, lng }) }} />

          <h3 className="mb-2 mt-5 font-semibold">What guests see on your website</h3>
          <div className="grid gap-2">
            {([
              ["approx", "Approximate area (recommended)", "A circle about 1 km wide around a spot near your place. Your exact address stays private."],
              ["exact", "Exact location", "The pin at your door. Good for hotels and homestays with a signboard."],
              ["off", "Don't show a map", "Guests see only the area and city."],
            ] as [MapMode, string, string][]).map(([v, label, hint]) => (
              <label key={v} className={cx("flex cursor-pointer gap-3 rounded-2xl border bg-white p-3", f.mapMode === v ? "border-teal ring-1 ring-teal" : "border-line")}>
                <input type="radio" name="mapMode" checked={f.mapMode === v} onChange={() => set("mapMode", v)} className="mt-1" />
                <span><b className="text-sm">{label}</b><span className="block text-xs text-muted">{hint}</span></span>
              </label>
            ))}
          </div>
          {!geo && f.mapMode !== "off" && <p className="mt-2 text-xs text-rust">Add a pin above so the map can show on your website.</p>}
        </div>
      )}

      {tab === "sync" && (s.has("ical") ? <>
        <h3 className="mb-1 font-semibold">1. Bring bookings in</h3>
        <p className="mb-2 text-xs text-muted">Airbnb: Listing → Availability → Connect calendars → Export calendar, copy the link. Booking.com: Calendar → Sync calendars → Export. Bookings come in every few minutes on their own. After adding a link, Save, then tap Sync now to bring bookings in straight away.</p>
        <SyncButton className="mb-3" />
        {feeds.map((x, i) => (
          <div key={i} className="mb-2 flex gap-2">
            <Select className="w-36" value={x.source} onChange={(e) => set("ical", feeds.map((y, j) => (j === i ? { ...y, source: e.target.value } : y)))} options={BOOKING_SOURCES} />
            <Input value={x.url} placeholder="https://www.airbnb.co.in/calendar/ical/…" onChange={(e) => set("ical", feeds.map((y, j) => (j === i ? { ...y, url: e.target.value } : y)))} />
            <button onClick={() => set("ical", feeds.filter((_, j) => j !== i))} className="rounded-full p-2 text-rust hover:bg-rust/10" aria-label="Remove"><Trash2 className="size-4" /></button>
          </div>
        ))}
        {feeds.length < MAX_CALENDARS
          ? <Button size="sm" tone="soft" onClick={() => set("ical", [...feeds, { source: "Airbnb", url: "" }])}><Plus className="size-3.5" /> Calendar link</Button>
          : <p className="text-xs text-muted">That&apos;s the most a listing can have: {MAX_CALENDARS} calendars.</p>}
        {s.can("owner") && <>
          <h3 className="mb-1 mt-6 font-semibold">2. Send your dates out</h3>
          {listing ? <CalendarLinks listingId={listing.id} /> : <p className="text-sm text-muted">Save the listing first, then open it again to get its links.</p>}
          {listing && feeds.some((x) => x.url.trim() && !((listing.ical ?? []) as { url: string }[]).some((y) => y.url === x.url)) && <p className="mt-2 text-xs text-rust">You added a calendar link above. Save, then open this again: some sites get a link of their own.</p>}
        </>}
      </> : <Locked feature="ical" />)}

      {tab === "ops" && (
        <div>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Wi-Fi name"><Input value={f.wifiName ?? ""} onChange={(e) => set("wifiName", e.target.value)} /></Field>
            <Field label="Wi-Fi password"><Input value={f.wifiPass ?? ""} onChange={(e) => set("wifiPass", e.target.value)} /></Field>
            <Field label="Default cleaning fee (₹)"><Input type="number" value={f.cleaningFee ?? ""} onChange={(e) => set("cleaningFee", e.target.value)} /></Field>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 font-semibold">Cleaning checklist</h3>
              {s.has("cleaning") ? <Field label="One item per line" hint="Created on each checkout day."><Textarea rows={6} value={f.checklist ?? ""} onChange={(e) => set("checklist", e.target.value)} /></Field> : <Locked feature="cleaning" />}
            </div>
            <div>
              <h3 className="mb-2 font-semibold">Guidebook</h3>
              {s.has("guidebook") ? <Field label="Shown to guests after check-in" hint="Directions, parking, how things work, nearby food, emergency numbers."><Textarea rows={6} value={f.guidebook ?? ""} onChange={(e) => set("guidebook", e.target.value)} /></Field> : <Locked feature="guidebook" />}
            </div>
          </div>
          {(s.has("owners") || s.has("gst")) && <div className="mt-5 grid gap-3 md:grid-cols-2">
            {s.has("owners") && <>
              <Field label="Owner (if you manage it for someone)"><Select value={f.ownerId ?? ""} onChange={(e) => set("ownerId", e.target.value)} options={[{ value: "", label: "I own it" }, ...s.of("owner").map((o) => ({ value: o.id, label: o.name }))]} /></Field>
              <Field label="Commission % for this listing" hint="Empty = owner's default"><Input type="number" value={f.commission ?? ""} onChange={(e) => set("commission", e.target.value)} /></Field>
            </>}
            {s.has("gst") && <>
              <Field label="GSTIN"><Input value={f.gstin ?? ""} onChange={(e) => set("gstin", e.target.value.toUpperCase())} /></Field>
              <Field label="GST rate %"><Input type="number" value={f.gstRate ?? ""} onChange={(e) => set("gstRate", e.target.value)} /></Field>
            </>}
          </div>}
        </div>
      )}
    </Sheet>
  );
}

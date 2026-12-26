"use client";
/* eslint-disable @next/next/no-img-element -- Cloudinary photos, resized in the URL */
import { useState } from "react";
import { Building2, CalendarSync, Globe, IndianRupee, Plus, Undo2 } from "lucide-react";
import { type Rec } from "@/lib/hostbook/core";
import { go } from "../App";
import { useStore } from "../store";
import { Badge, Button, Card, Empty, PageHead } from "../ui";
import { ListingEditor } from "./ListingEditor";

export function Listings({ query = "" }: { query?: string }) {
  const s = useStore();
  const all = s.of("listing");
  const active = all.filter((l) => !l.archived), archived = all.filter((l) => l.archived);
  const [edit, setEdit] = useState<Rec | "new" | null>(new URLSearchParams(query).get("add") ? "new" : null);
  const limit = s.me.access.listingLimit;
  const full = active.length >= limit;
  const tryAdd = () => (full ? s.upsell("listings") : setEdit("new"));
  const restore = async (l: Rec) => { try { await s.save("listing", { archived: false }, l.id); } catch (e) { s.toast((e as Error).message, "bad"); } };
  return (
    <div>
      <PageHead title="Listings" sub={`${active.length} of ${limit} on your ${s.me.access.plan.name} plan`} action={s.can("owner") && <Button onClick={tryAdd}><Plus className="size-4" /> Listing</Button>} />
      {active.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {active.map((l) => (
            <Card key={l.id} className="cursor-pointer hover:border-teal/40" onClick={() => s.can("owner") && setEdit(l)}>
              <div className="flex items-start justify-between gap-2">
                {Array.isArray(l.photos) && l.photos[0] ? <img src={String(l.photos[0]).replace("/upload/", "/upload/c_fill,w_160,h_120,q_auto,f_auto/")} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" /> : null}
                <div className="min-w-0 flex-1"><b className="text-lg">{l.name}</b><p className="text-sm text-muted">{[l.city, l.checkIn && `In ${l.checkIn}`, l.checkOut && `Out ${l.checkOut}`].filter(Boolean).join(" · ")}</p></div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {Array.isArray(l.ical) && l.ical.length > 0 && <Badge tone="teal"><CalendarSync className="size-3" />{l.ical.length} synced</Badge>}
                  {l.onSite === true && <Badge tone="ok"><Globe className="size-3" />On website</Badge>}
                </div>
              </div>
              <p className="mt-2 text-xs text-muted">{s.of("booking").filter((b) => b.listingId === l.id && b.status !== "cancelled").length} bookings · {s.of("task").filter((t) => t.listingId === l.id && t.active !== false).length} tasks</p>
              {s.can("money") && <Button size="sm" tone="soft" className="mt-3" onClick={(e) => { e.stopPropagation(); go(`money/${l.id}`); }}><IndianRupee className="size-3.5" /> Ledger &amp; profit</Button>}
            </Card>
          ))}
        </div>
      ) : <Empty icon={<Building2 />} title="No listings yet" text="Add each flat, room or villa you host." action={s.can("owner") && <Button onClick={tryAdd}>Add listing</Button>} />}
      {archived.length > 0 && <div className="mt-6"><h3 className="mb-2 text-sm font-semibold text-muted">Archived</h3>{archived.map((l) => <div key={l.id} className="mb-2 flex items-center justify-between rounded-xl border border-line bg-white px-4 py-2 text-sm"><span>{l.name}</span>{s.can("owner") && <Button size="sm" tone="ghost" onClick={() => restore(l)}><Undo2 className="size-3.5" /> Restore</Button>}</div>)}</div>}
      {edit && <ListingEditor listing={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

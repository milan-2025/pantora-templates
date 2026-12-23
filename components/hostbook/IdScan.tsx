"use client";
/**
 * "Fill in from an ID" on the host's forms (booking, guest): take or upload the front and back of one guest's ID. The
 * details are read on this device (./readId) into the form's empty fields; the photos are saved with the form.
 */
import { useEffect, useRef, useState } from "react";
import { Camera, FileText, Images, ScanLine, X } from "lucide-react";
import type { IdRead } from "@/lib/hostbook/quick";
import type { Rec } from "@/lib/hostbook/core";
import { ID_ACCEPT, api, fileKind, uploadSigned } from "./api";
import { IdStatus } from "./IdStatus";
import { useIdReader } from "./readId";
import { useStore } from "./store";

type Shot = { key: string; file: File; url: string; state: "reading" | "read" | "unread"; name: string; back: boolean };
let made = 0;

/** `onRead` gets what was read and the photo's key; `onRemove` gets the key when that photo is taken out again. */
export function useIdScan({ onRead, onRemove }: { onRead: (r: IdRead, photo: string) => void; onRemove: (photo: string) => void }) {
  const s = useStore();
  const reader = useIdReader();
  const [shots, setShots] = useState<Shot[]>([]);
  const kept = useRef(new Set<string>()), saved = useRef(new Set<string>()), urls = useRef<string[]>([]);
  // Reading takes a while, so what's called at the end is the form's latest version.
  const read = useRef(onRead);
  useEffect(() => { read.current = onRead; });
  useEffect(() => { const u = urls.current; return () => u.forEach((x) => URL.revokeObjectURL(x)); }, []);

  const add = (files: FileList | null) => {
    const chosen = [...(files ?? [])];
    if (chosen.length > 2 - shots.length) s.toast("Only the front and back of one ID go here", "bad");
    const fresh = chosen.slice(0, 2 - shots.length).map((file): Shot => {
      const photo = fileKind(file) === "image";
      const url = photo ? URL.createObjectURL(file) : "";
      if (url) urls.current.push(url);
      return { key: `s${++made}`, file, url, state: photo ? "reading" : "unread", name: "", back: false };
    });
    setShots((x) => [...x, ...fresh]);
    for (const p of fresh) {
      kept.current.add(p.key);
      if (p.state === "reading") void reader.read(p.file).then((r) => {
        if (!kept.current.has(p.key)) return;
        setShots((x) => x.map((y) => (y.key === p.key ? { ...y, state: r && (r.name || r.idNumber) ? "read" : "unread", name: r?.name ?? "", back: Boolean(r?.back) } : y)));
        if (r) read.current(r, p.key);
      });
    }
  };
  const remove = (key: string) => { kept.current.delete(key); setShots((x) => x.filter((y) => y.key !== key)); onRemove(key); };
  /** Front first, unless the photos themselves say otherwise. */
  const sideOf = (i: number) => (shots.length === 1 ? (shots[0].back ? "back" : "front") : shots[0].back && !shots[1].back ? ["back", "front"][i] : ["front", "back"][i]);
  /** Saves the photos to the guest. Safe to call again after a lost connection: what's already saved is skipped. */
  const upload = async (guestId: string): Promise<Rec | null> => {
    let g: Rec | null = null;
    for (const [i, p] of shots.entries()) {
      if (saved.current.has(p.key)) continue;
      const kind = fileKind(p.file);
      try {
        const sig = await api("ids/sign", { body: { guestId, kind } });
        await uploadSigned(sig, p.file);
        g = (await api("ids/add", { body: { guestId, publicId: sig.publicId, side: sideOf(i), format: kind === "image" ? "jpg" : kind } })).item as Rec;
      } catch (e) { throw e instanceof TypeError ? new Error("The ID photo didn't upload. Check your internet and tap Save again.") : e; }
      s.put(g);
      saved.current.add(p.key);
    }
    return g;
  };
  return { shots, add, remove, skip: reader.skip, upload, sideOf, reading: shots.some((x) => x.state === "reading"), name: shots.find((x) => x.name)?.name ?? "" };
}

/** The photo buttons, what's happening, and a warning when the ID isn't in the name on the form. */
export function IdScan({ scan, name }: { scan: ReturnType<typeof useIdScan>; name: unknown }) {
  const { shots, reading } = scan;
  const pick = "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2.5 text-center text-sm font-semibold text-teal focus-within:ring-2 focus-within:ring-teal/30";
  return (
    <div className="rounded-2xl border border-dashed border-teal/40 bg-mist/60 p-3">
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-teal"><ScanLine className="size-4" /> Fill in from an ID (optional)</p>
      {shots.length > 0 && <div className="mb-2 flex gap-2">
        {shots.map((p, i) => (
          <div key={p.key} className="relative">
            {p.url
              // eslint-disable-next-line @next/next/no-img-element -- a photo still on this device
              ? <img src={p.url} alt={`ID ${scan.sideOf(i)}`} className="h-16 w-24 rounded-lg bg-sand object-cover" />
              : <span className="grid h-16 w-24 place-items-center rounded-lg bg-sand text-teal"><FileText className="size-5" /></span>}
            <button type="button" onClick={() => scan.remove(p.key)} aria-label={`Remove ID ${scan.sideOf(i)}`} className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-white text-rust shadow"><X className="size-3.5" /></button>
          </div>
        ))}
      </div>}
      {shots.length < 2 && <div className="flex gap-2">
        <label className={pick}><Camera className="size-4" /> {shots.length ? "Take back" : "Take ID photo"}
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { scan.add(e.target.files); e.target.value = ""; }} />
        </label>
        <label className={pick}><Images className="size-4" /> {shots.length ? "Upload back" : "Upload ID"}
          <input type="file" accept={ID_ACCEPT} multiple={!shots.length} className="sr-only" onChange={(e) => { scan.add(e.target.files); e.target.value = ""; }} />
        </label>
      </div>}
      <IdStatus state={!shots.length ? "" : reading ? "reading" : shots.some((x) => x.state === "read") ? "read" : "unread"} skip={scan.skip} idName={scan.name} name={name} />
    </div>
  );
}

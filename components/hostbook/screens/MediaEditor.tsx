"use client";
/* eslint-disable @next/next/no-img-element -- Cloudinary photos, resized in the URL */
/**
 * Photos and videos for one listing's website page: pick or drop many at once (straight to Cloudinary, with progress),
 * reorder (drag, or the arrows on phones), choose the cover, add captions and, if the host groups by room, a room.
 */
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Play, Star, Trash2, Video } from "lucide-react";
import { MAX_PHOTO_MB, MAX_SITE_PHOTOS, MAX_SITE_VIDEOS, MAX_VIDEO_MB, type MediaInfo, type SiteRoom } from "@/lib/hostbook/site";
import { uploadSiteMedia } from "../api";
import { useStore } from "../store";
import { Button, Locked, cx } from "../ui";

type Job = { key: string; name: string; progress: number; error?: string };
export type MediaValue = { photos: string[]; videos: string[]; media: MediaInfo };

const thumb = (url: string, w = 320, h = 240) =>
  url.includes("/video/upload/")
    ? url.replace("/video/upload/", `/video/upload/so_1,c_fill,w_${w},h_${h},q_auto/`).replace(/\.\w+$/, ".jpg")
    : url.replace("/image/upload/", `/image/upload/c_fill,w_${w},h_${h},q_auto,f_auto/`);

const move = <T,>(a: T[], from: number, to: number) => {
  if (to < 0 || to >= a.length || from === to) return a;
  const b = [...a];
  const [x] = b.splice(from, 1);
  b.splice(to, 0, x);
  return b;
};

export function MediaEditor({ value, onChange, rooms }: { value: MediaValue; onChange: (v: MediaValue) => void; rooms: SiteRoom[] }) {
  const s = useStore();
  const canVideo = s.has("videos");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const [drag, setDrag] = useState<{ kind: "photos" | "videos"; i: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Uploads finish one by one; keep the latest value so each adds to what's there now.
  const latest = useRef(value);
  latest.current = value;
  const emit = (v: MediaValue) => { latest.current = v; onChange(v); };

  const upd = (key: string, p: Partial<Job>) => setJobs((j) => j.map((x) => (x.key === key ? { ...x, ...p } : x)));

  async function upload(list: FileList | File[]) {
    const files = Array.from(list);
    let photoRoom = MAX_SITE_PHOTOS - latest.current.photos.length;
    let videoRoom = canVideo ? MAX_SITE_VIDEOS - latest.current.videos.length : 0;
    const queue: { f: File; type: "image" | "video"; key: string }[] = [];
    const added: Job[] = [];
    for (const f of files) {
      const key = `${Date.now()}-${Math.random()}`;
      const type = f.type.startsWith("video/") ? "video" : f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name) ? "image" : null;
      const fail = (error: string) => added.push({ key, name: f.name, progress: 0, error });
      if (!type) { fail("Not a photo or video"); continue; }
      if (type === "video" && !canVideo) { fail("Videos are on paid plans"); continue; }
      const max = (type === "video" ? MAX_VIDEO_MB : MAX_PHOTO_MB) * 1048576;
      if (f.size > max) { fail(`Too large (max ${type === "video" ? MAX_VIDEO_MB : MAX_PHOTO_MB} MB)`); continue; }
      if (type === "image" && photoRoom-- <= 0) { fail(`Up to ${MAX_SITE_PHOTOS} photos`); continue; }
      if (type === "video" && videoRoom-- <= 0) { fail(`Up to ${MAX_SITE_VIDEOS} videos`); continue; }
      added.push({ key, name: f.name, progress: 0 });
      queue.push({ f, type, key });
    }
    setJobs((j) => [...j.filter((x) => !x.error && x.progress < 1), ...added]);
    // Two at a time: quick on Wi-Fi without choking a phone connection.
    const run = async () => {
      for (let q = queue.shift(); q; q = queue.shift()) {
        try {
          const url = await uploadSiteMedia(q.f, q.type, (p) => upd(q!.key, { progress: Math.min(0.99, p) }));
          const v = latest.current;
          emit(q.type === "image" ? { ...v, photos: [...v.photos, url].slice(0, MAX_SITE_PHOTOS) } : { ...v, videos: [...v.videos, url].slice(0, MAX_SITE_VIDEOS) });
          upd(q.key, { progress: 1 });
        } catch (e) { upd(q.key, { error: (e as Error).message }); }
      }
    };
    await Promise.all([run(), run()]);
    setJobs((j) => j.filter((x) => x.error));
  }

  const setInfo = (url: string, p: { c?: string; r?: string }) => emit({ ...value, media: { ...value.media, [url]: { ...value.media[url], ...p } } });
  const remove = (kind: "photos" | "videos", url: string) => {
    const media = { ...value.media };
    delete media[url];
    emit({ ...value, [kind]: value[kind].filter((u) => u !== url), media });
  };
  const reorder = (kind: "photos" | "videos", from: number, to: number) => emit({ ...value, [kind]: move(value[kind], from, to) });

  const tile = (kind: "photos" | "videos", url: string, i: number) => {
    const list = value[kind];
    const info = value.media[url] ?? {};
    return (
      <li
        key={url}
        draggable
        onDragStart={() => setDrag({ kind, i })}
        onDragOver={(e) => { if (drag?.kind === kind) e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (drag?.kind === kind) reorder(kind, drag.i, i); setDrag(null); }}
        onDragEnd={() => setDrag(null)}
        className={cx("overflow-hidden rounded-2xl border bg-white", kind === "photos" && i === 0 ? "border-teal ring-2 ring-teal" : "border-line", drag?.kind === kind && drag.i === i && "opacity-50")}
      >
        <div className="relative aspect-[4/3] bg-mist">
          <img src={thumb(url)} alt="" className="size-full object-cover" loading="lazy" />
          {kind === "videos" && <span className="absolute inset-0 grid place-items-center"><span className="grid size-10 place-items-center rounded-full bg-white/90 text-teal"><Play className="size-4 fill-current" /></span></span>}
          {kind === "photos" && i === 0 && <span className="absolute left-2 top-2 rounded-full bg-teal px-2 py-0.5 text-[11px] font-semibold text-white">Cover</span>}
          <div className="absolute right-1.5 top-1.5 flex gap-1">
            <button type="button" onClick={() => reorder(kind, i, i - 1)} disabled={i === 0} className="grid size-7 place-items-center rounded-full bg-white/90 text-ink disabled:opacity-40" aria-label="Move earlier"><ArrowLeft className="size-3.5" /></button>
            <button type="button" onClick={() => reorder(kind, i, i + 1)} disabled={i === list.length - 1} className="grid size-7 place-items-center rounded-full bg-white/90 text-ink disabled:opacity-40" aria-label="Move later"><ArrowRight className="size-3.5" /></button>
          </div>
        </div>
        <div className="space-y-1.5 p-2">
          <input value={info.c ?? ""} onChange={(e) => setInfo(url, { c: e.target.value.slice(0, 120) })} placeholder="Caption (optional)" className="w-full rounded-lg border border-line px-2 py-1 text-xs outline-none focus:border-teal" />
          {rooms.length > 0 && (
            <select value={info.r ?? ""} onChange={(e) => setInfo(url, { r: e.target.value })} className="w-full rounded-lg border border-line bg-white px-2 py-1 text-xs" aria-label="Room">
              <option value="">No room</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          )}
          <div className="flex items-center justify-between gap-1">
            {kind === "photos" && i > 0 ? <button type="button" onClick={() => reorder(kind, i, 0)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal"><Star className="size-3" /> Make cover</button> : <span />}
            <button type="button" onClick={() => remove(kind, url)} className="rounded-full p-1 text-rust hover:bg-rust/10" aria-label={kind === "photos" ? "Remove photo" : "Remove video"}><Trash2 className="size-3.5" /></button>
          </div>
        </div>
      </li>
    );
  };

  const full = value.photos.length >= MAX_SITE_PHOTOS && (!canVideo || value.videos.length >= MAX_SITE_VIDEOS);
  return (
    <div>
      <div
        onDragOver={(e) => { if (!drag && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { if (!drag && e.dataTransfer.files.length) { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); } }}
        className={cx("rounded-2xl border-2 border-dashed p-5 text-center transition", over ? "border-teal bg-mist" : "border-line bg-white")}
      >
        <ImagePlus className="mx-auto size-7 text-teal" />
        <p className="mt-1 text-sm"><b>Drag photos{canVideo ? " and videos" : ""} here</b>, or</p>
        <Button type="button" size="sm" className="mt-2" disabled={full} onClick={() => fileRef.current?.click()}>Choose files</Button>
        <p className="mt-2 text-[11px] text-muted">
          Up to {MAX_SITE_PHOTOS} photos ({MAX_PHOTO_MB} MB each){canVideo ? ` and ${MAX_SITE_VIDEOS} videos (${MAX_VIDEO_MB} MB each)` : ""}. Select many at once. The first photo is the cover.
        </p>
        <input ref={fileRef} type="file" accept={canVideo ? "image/*,video/*" : "image/*"} multiple hidden onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />
      </div>

      {jobs.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {jobs.map((j) => (
            <li key={j.key} className="rounded-xl bg-white px-3 py-2 text-xs">
              <div className="flex justify-between gap-2"><span className="truncate">{j.name}</span><span className={j.error ? "text-rust" : "text-muted"}>{j.error || `${Math.round(j.progress * 100)}%`}</span></div>
              {!j.error && <div className="mt-1 h-1 overflow-hidden rounded-full bg-mist"><div className="h-full bg-teal transition-all" style={{ width: `${j.progress * 100}%` }} /></div>}
            </li>
          ))}
        </ul>
      )}

      <h4 className="mb-2 mt-5 text-sm font-semibold">Photos ({value.photos.length}/{MAX_SITE_PHOTOS})</h4>
      {value.photos.length ? <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{value.photos.map((u, i) => tile("photos", u, i))}</ul> : <p className="text-sm text-muted">No photos yet. Listings with 10 or more good photos get far more enquiries.</p>}

      <h4 className="mb-2 mt-6 flex items-center gap-1.5 text-sm font-semibold"><Video className="size-4" /> Videos{canVideo ? ` (${value.videos.length}/${MAX_SITE_VIDEOS})` : ""}</h4>
      {canVideo ? (
        value.videos.length ? <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{value.videos.map((u, i) => tile("videos", u, i))}</ul> : <p className="text-sm text-muted">A short walk-through video (under a minute) helps guests picture the place.</p>
      ) : <Locked feature="videos" />}
    </div>
  );
}

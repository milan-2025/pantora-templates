"use client";
/** Small fetch wrapper for /api/hostbook. The sign-in token and chosen team live in localStorage on this device. */

export class ApiError extends Error {
  constructor(message: string, public status: number, public extra: Record<string, unknown> = {}) { super(message); }
}

const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } },
};
export const session = {
  token: () => ls.get("hb_token"),
  account: () => ls.get("hb_acct"),
  setToken: (t: string | null) => ls.set("hb_token", t),
  setAccount: (a: string | null) => ls.set("hb_acct", a),
  cache: (acct: string) => { try { return JSON.parse(ls.get(`hb_cache:${acct}`) || "null"); } catch { return null; } },
  saveCache: (acct: string, v: unknown) => { try { ls.set(`hb_cache:${acct}`, JSON.stringify(v)); } catch { /* full: skip */ } },
  clear: () => {
    try { Object.keys(localStorage).filter((k) => k.startsWith("hb_")).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
    try { caches.delete("hb-auth"); } catch { /* ignore */ }
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const t = session.token(), a = session.account();
  if (t) headers.authorization = `Bearer ${t}`;
  if (a) headers["x-hb-account"] = a;
  let res: Response;
  try {
    res = await fetch(`/api/hostbook/${path}`, { method: opts.method ?? (opts.body ? "POST" : "GET"), headers, body: opts.body ? JSON.stringify(opts.body) : undefined, cache: "no-store" });
  } catch {
    throw new ApiError("You're offline. Changes need an internet connection.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== "auth/verify" && path !== "auth/password") window.dispatchEvent(new Event("hb-signed-out"));
    // The free period ran out while the app was open: the store reloads the plan and shows the upgrade screen.
    if (res.status === 402 && data.reason === "trial") window.dispatchEvent(new Event("hb-trial-ended"));
    throw new ApiError(data.error || "Something went wrong", res.status, data);
  }
  return data as T;
}

/** Calls an endpoint that answers with a file (like a .zip) and saves it on this device. */
export async function apiDownload(path: string, body: unknown, fallbackName = "download") {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const t = session.token(), a = session.account();
  if (t) headers.authorization = `Bearer ${t}`;
  if (a) headers["x-hb-account"] = a;
  let res: Response;
  try { res = await fetch(`/api/hostbook/${path}`, { method: "POST", headers, body: JSON.stringify(body), cache: "no-store" }); }
  catch { throw new ApiError("You're offline. Downloads need an internet connection.", 0); }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) window.dispatchEvent(new Event("hb-signed-out"));
    throw new ApiError(data.error || "Something went wrong", res.status, data);
  }
  const cd = res.headers.get("content-disposition") ?? "";
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd)?.[1];
  const name = star ? decodeURIComponent(star) : /filename="([^"]+)"/i.exec(cd)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const el = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(el); el.click(); el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return { name, missing: Number(res.headers.get("x-hb-missing") ?? 0) };
}

/** Shrinks a photo in the browser (JPEG, longest side `max` px) before uploading, to save data and Cloudinary credits. */
export async function shrink(file: File, max = 1600): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/heic") return file;
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return file;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok) => canvas.toBlob((b) => ok(b ?? file), "image/jpeg", 0.82));
}

/** What the ID upload buttons take: photos, PDFs and Word documents. */
export const ID_ACCEPT = "image/*,application/pdf,.pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
/** What kind of file this is, as the upload signing expects it. */
export function fileKind(file: File): "pdf" | "doc" | "docx" | "image" {
  const ext = (file.name.match(/\.(\w+)$/)?.[1] ?? "").toLowerCase();
  if (file.type === "application/pdf" || ext === "pdf") return "pdf";
  if (ext === "docx" || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return "docx";
  if (ext === "doc" || file.type === "application/msword") return "doc";
  return "image";
}
const MAX_UPLOAD_MB = 10;

/** Uploads straight to Cloudinary with fields the server signed. Photos are shrunk first; PDFs and documents go as they are. */
export async function uploadSigned(sig: { url: string; fields: Record<string, string | number> }, file: File) {
  const photo = fileKind(file) === "image";
  const blob = photo ? await shrink(file) : file;
  if (blob.size > MAX_UPLOAD_MB * 1024 * 1024) throw new ApiError(`That file is over ${MAX_UPLOAD_MB} MB. Please upload a smaller one or a photo.`, 413);
  const fd = new FormData();
  for (const [k, v] of Object.entries(sig.fields)) fd.append(k, String(v));
  fd.append("file", blob, photo && blob !== file ? file.name.replace(/\.\w+$/, "") + ".jpg" : file.name);
  const res = await fetch(sig.url, { method: "POST", body: fd });
  if (!res.ok) throw new ApiError(res.status === 400 ? "That file type can't be uploaded. Please use a photo, PDF or Word file." : "Upload failed. Please try again.", res.status);
  return res.json();
}

/**
 * Website photo or video straight to Cloudinary, with progress (0–1). Photos are shrunk first (2000 px);
 * videos go as they are. Returns the delivery URL.
 */
export async function uploadSiteMedia(file: File, type: "image" | "video", onProgress?: (p: number) => void): Promise<string> {
  const sig = await api<{ url: string; fields: Record<string, string | number> }>("site/sign", { body: { type } });
  const body: Blob = type === "image" ? await shrink(file, 2000) : file;
  const fd = new FormData();
  for (const [k, v] of Object.entries(sig.fields)) fd.append(k, String(v));
  fd.append("file", body, type === "image" && body !== file ? file.name.replace(/\.\w+$/, "") + ".jpg" : file.name);
  return new Promise((ok, fail) => {
    const x = new XMLHttpRequest();
    x.open("POST", sig.url);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    x.onerror = () => fail(new ApiError("Upload failed. Check your internet and try again.", 0));
    x.onload = () => {
      let r: { secure_url?: string; error?: { message?: string } } = {};
      try { r = JSON.parse(x.responseText); } catch { /* not JSON */ }
      if (x.status >= 200 && x.status < 300 && r.secure_url) ok(r.secure_url);
      else fail(new ApiError(r.error?.message || "Upload failed. Please try again.", x.status));
    };
    x.send(fd);
  });
}

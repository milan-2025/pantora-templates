"use client";

import type { PdfConfig, PdfEvent } from "@/lib/pdfInvite/design";

export type Cred = { slug: string; token: string };
export type Family = { n: string; p: string; g: string; s?: number; k?: string; e?: string[]; en?: string[] };
export type Design = { b: string; g: string; date: string; ev: PdfEvent[]; pdf: PdfConfig };
export type Plan = { id: string; name: string; price: number; tagline: string; badge: string; features: string[] };

/** Same editing session as the invite website's editor, so the two don't lock each other out in one tab. */
export function sessionId() {
  try {
    let s = sessionStorage.getItem("shaadi.sid");
    if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem("shaadi.sid", s); }
    return s;
  } catch { return "pdf"; }
}
export class ApiError extends Error { constructor(message: string, public status: number, public data: Record<string, unknown> = {}) { super(message); } }

export async function api<T = Record<string, unknown>>(method: string, path: string, body?: unknown, cred?: Cred | null, keepalive = false): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method, keepalive,
    headers: { "Content-Type": "application/json", ...(cred ? { "x-edit-token": cred.token, "x-edit-session": sessionId() } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(j.error || "Something went wrong. Please try again.", res.status, j as Record<string, unknown>);
  return j;
}

const KEY = "pdfinvite";
export function readCred(key = KEY): Cred | null {
  try { const c = JSON.parse(localStorage.getItem(key) || "null"); return c?.slug && c?.token ? { slug: c.slug, token: c.token } : null; } catch { return null; }
}
export const writeCred = (c: Cred | null) => { try { if (c) localStorage.setItem(KEY, JSON.stringify(c)); else localStorage.removeItem(KEY); } catch { /* private mode */ } };
export const readDraft = (): Design | null => { try { return JSON.parse(localStorage.getItem(`${KEY}.draft`) || "null"); } catch { return null; } };
export const writeDraft = (d: Design | null) => { try { if (d) localStorage.setItem(`${KEY}.draft`, JSON.stringify(d)); else localStorage.removeItem(`${KEY}.draft`); } catch { /* full or private */ } };

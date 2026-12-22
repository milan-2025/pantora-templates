"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getPayload } from "payload";
import config from "@payload-config";
import { type LogEntry, type Status, STATUS_LABELS } from "@/lib/followups/core";
import { saveFollowUp, sendFollowUpEmail } from "@/lib/followups/server";

type Result = { ok: boolean; error?: string };

/** Every action checks the admin login itself: server actions can be called without opening the page. */
async function admin() {
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: await headers() });
  if (!user) throw new Error("Not allowed");
  return { payload, by: String((user as { name?: string }).name || user.email || "Admin") };
}

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const validContact = (c: string) => /^tel:\d{10,15}$/.test(c) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);
const done = (): Result => {
  revalidatePath("/admin/follow-ups");
  return { ok: true };
};

/** Records a WhatsApp, a call or a note. */
export async function logContact(contactRaw: string, kindRaw: string, textRaw: string): Promise<Result> {
  const { payload, by } = await admin();
  const contact = clean(contactRaw, 200), text = clean(textRaw, 3000);
  const kind = (["whatsapp", "call", "note"] as const).find((k) => k === kindRaw) as LogEntry["kind"] | undefined;
  if (!kind || !validContact(contact)) return { ok: false, error: "Something is missing. Please reload the page." };
  if (kind === "note" && !text) return { ok: false, error: "Type a note first." };
  await saveFollowUp(payload, contact, { entry: { by, kind, text } });
  return done();
}

export async function sendEmail(contactRaw: string, subjectRaw: string, textRaw: string): Promise<Result> {
  const { payload, by } = await admin();
  const contact = clean(contactRaw, 200), subject = clean(subjectRaw, 200).replace(/[\r\n]+/g, " "), text = clean(textRaw, 3000);
  if (!validContact(contact) || contact.startsWith("tel:")) return { ok: false, error: "This person has no email address." };
  if (!subject || !text) return { ok: false, error: "Type a subject and a message." };
  const r = await sendFollowUpEmail(payload, contact, subject, text);
  if (!r.sent) return { ok: false, error: r.error };
  await saveFollowUp(payload, contact, { entry: { by, kind: "email", text: `${subject}\n\n${text}` } });
  return done();
}

/** `date` is a plain YYYY-MM-DD (Indian time), or "" for no date. Leave it out to keep the date as it is. */
export async function setFollowUp(contactRaw: string, change: { status?: string; date?: string }): Promise<Result> {
  const { payload } = await admin();
  const contact = clean(contactRaw, 200);
  const status = change.status !== undefined && change.status in STATUS_LABELS ? (change.status as Status) : undefined;
  if (!validContact(contact) || (change.date && !/^\d{4}-\d{2}-\d{2}$/.test(change.date))) return { ok: false, error: "Something is missing. Please reload the page." };
  const nextAt = change.date === undefined ? undefined : change.date ? new Date(`${change.date}T00:00:00+05:30`).toISOString() : null;
  await saveFollowUp(payload, contact, { status, nextAt });
  return done();
}

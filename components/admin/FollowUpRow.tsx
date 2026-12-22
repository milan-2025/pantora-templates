"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "@payloadcms/ui";
import { formatINR } from "@/lib/format";
import { STAGES, STATUS_LABELS, draftMessage, type Item, type LogEntry, type OpenStage, type Person } from "@/lib/followups/core";
import { logContact, sendEmail, setFollowUp } from "./followUpActions";
import css from "./followUps.module.css";

const day = (v: string) => new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
/** YYYY-MM-DD in Indian time, for the date box. */
const dateBox = (v?: string | null) => (v ? new Date(v).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "");
const KINDS: Record<LogEntry["kind"], string> = { whatsapp: "WhatsApp", call: "Call", email: "Email", note: "Note" };
type Panel = "whatsapp" | "email" | "call" | "note" | null;

export function FollowUpRow({ person: p, won, optedOut, site }: { person: Person; won: Item[]; optedOut: boolean; site: string }) {
  const [panel, setPanel] = useState<Panel>(null);
  const [about, setAbout] = useState(0);
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [busy, start] = useTransition();
  const f = p.followUp;
  const items = p.open.length ? p.open : won;

  const fill = (channel: "whatsapp" | "email", index: number) => {
    const m = draftMessage(p.name, items[index], site, channel);
    setAbout(index); setSubject(m.subject); setText(m.text);
  };
  const open = (next: Exclude<Panel, null>) => {
    if (panel === next) return setPanel(null);
    if ((next === "whatsapp" || next === "email") && p.open.length) fill(next, 0);
    else { setText(""); setSubject(""); }
    setPanel(next);
  };
  const run = (job: () => Promise<{ ok: boolean; error?: string }>, message: string) =>
    start(async () => {
      try {
        const r = await job();
        if (!r.ok) return void toast.error(r.error ?? "That didn't work. Please try again.");
        toast.success(message);
        setPanel(null);
      } catch {
        toast.error("That didn't work. Check your connection and that you're still logged in.");
      }
    });

  const submit = () => {
    if (panel === "whatsapp") {
      // Opened before saving: browsers block new tabs that don't come straight from the click.
      window.open(`https://wa.me/${p.phone}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      run(() => logContact(p.key, "whatsapp", text), "Saved as contacted");
    } else if (panel === "email") run(() => sendEmail(p.key, subject, text), "Email sent");
    else if (panel === "call") run(() => logContact(p.key, "call", text), "Call saved");
    else if (panel === "note") run(() => logContact(p.key, "note", text), "Note saved");
  };
  const submitLabel = { whatsapp: "Open WhatsApp", email: "Send email", call: "Save call", note: "Save note" };
  const writes = panel === "whatsapp" || panel === "email";

  return (
    <li className={css.row}>
      <div className={css.head}>
        <div className={css.who}>
          <strong>{p.name || p.email || `+${p.phone}`}</strong>
          <span className={css.contact}>
            {p.email && <span>{p.email}</span>}
            {p.phone && <a href={`tel:+${p.phone}`}>+{p.phone}</a>}
            {optedOut && <span className={css.off}>Unsubscribed from emails</span>}
          </span>
        </div>
        <div className={css.actions}>
          {p.phone && <button type="button" className={css.button} aria-expanded={panel === "whatsapp"} onClick={() => open("whatsapp")}>WhatsApp</button>}
          {p.email && !optedOut && <button type="button" className={css.button} aria-expanded={panel === "email"} onClick={() => open("email")}>Email</button>}
          {p.phone && <button type="button" className={css.button} aria-expanded={panel === "call"} onClick={() => open("call")}>Call</button>}
          <button type="button" className={css.button} aria-expanded={panel === "note"} onClick={() => open("note")}>Note</button>
        </div>
      </div>

      <ul className={css.items}>
        {p.open.map((i, n) => (
          <li key={`${i.admin}-${n}`}>
            <span className={css.stage} data-stage={i.stage}>{STAGES[i.stage as OpenStage]}</span>
            <Link href={i.admin}>{i.label}</Link>
            <span className={css.meta}>
              {[i.amount && i.stage === "unpaid" ? formatINR(i.amount) : "", i.detail, i.exact ? day(i.at) : `last active ${day(i.at)}`, i.stage === "trial" && i.endsAt ? `free until ${day(i.endsAt)}` : ""].filter(Boolean).join(" · ")}
            </span>
          </li>
        ))}
        {p.bought.map((i, n) => (
          <li key={`b-${i.admin}-${n}`}>
            <span className={css.stage} data-stage="paid">Bought</span>
            <Link href={i.admin}>{i.label}</Link>
            <span className={css.meta}>{[i.amount ? formatINR(i.amount) : "", day(i.at)].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </ul>

      {panel && (
        <div className={css.panel}>
          {writes && p.open.length > 1 && (
            <label className={css.field}>
              About
              <select value={about} onChange={(e) => fill(panel, Number(e.target.value))}>
                {p.open.map((i, n) => <option key={n} value={n}>{i.label}: {STAGES[i.stage as OpenStage].toLowerCase()}</option>)}
              </select>
            </label>
          )}
          {panel === "call" && <p className={css.meta}><a href={`tel:+${p.phone}`}>Call +{p.phone}</a>, then write down how it went.</p>}
          {panel === "email" && (
            <label className={css.field}>
              Subject
              <input type="text" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
            </label>
          )}
          <label className={css.field}>
            {writes ? "Message" : panel === "call" ? "What they said (optional)" : "Note (only you see it)"}
            <textarea rows={writes ? 9 : 3} value={text} maxLength={3000} onChange={(e) => setText(e.target.value)} />
          </label>
          <div className={css.actions}>
            <button type="button" className="btn btn--style-primary btn--size-small" style={{ margin: 0 }} disabled={busy || (panel !== "call" && !text.trim())} onClick={submit}>
              {busy ? "Saving…" : submitLabel[panel]}
            </button>
            <button type="button" className={css.button} onClick={() => setPanel(null)}>Cancel</button>
          </div>
        </div>
      )}

      <div className={css.foot}>
        <label>
          Status{" "}
          <select value={f.status} disabled={busy} onChange={(e) => { const status = e.target.value; run(() => setFollowUp(p.key, { status }), "Status saved"); }}>
            {Object.entries(STATUS_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label>
          Contact again on{" "}
          <input key={f.nextAt ?? "none"} type="date" defaultValue={dateBox(f.nextAt)} disabled={busy}
            // Saved on leaving the box, so typing a date by hand doesn't save half of it.
            onBlur={(e) => { const date = e.target.value; if (date !== dateBox(f.nextAt)) run(() => setFollowUp(p.key, { date }), "Date saved"); }} />
        </label>
        {f.lastContactedAt && <span className={css.meta}>Last contacted {day(f.lastContactedAt)}</span>}
      </div>

      {f.log.length > 0 && (
        <details className={css.history}>
          <summary>History ({f.log.length})</summary>
          <ol>
            {f.log.map((e, n) => (
              <li key={`${e.at}-${n}`}>
                <span className={css.meta}>{KINDS[e.kind]} · {day(e.at)} · {e.by}</span>
                {e.text && <div className={css.logText}>{e.text}</div>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}

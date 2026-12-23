"use client";

import { useMemo, useState } from "react";
import { Choices, CopyButton, Field, Group, ResultBar, Segmented, TextBox, shareOnWhatsApp } from "@/components/tools/ToolUi";
import { SmartLink } from "@/components/ui/SmartLink";
import { DEFAULT_MSG, MSG_KINDS, MSG_LANGS, MSG_TONES, writeMessage, type MsgInput } from "@/lib/tools/inviteMessage";

const ACCENT = "#A23A2F";
const TINT = "#F8E1DD";
/** WhatsApp shows *words* in bold; the preview does the same. */
const bold = (s: string) => s.split(/(\*[^*\n]+\*)/).map((x, i) => (/^\*.+\*$/.test(x) ? <strong key={i}>{x.slice(1, -1)}</strong> : x));

/** The writer on /wedding-invitation-message. */
export function InviteMessageWriter() {
  const [v, setV] = useState<MsgInput>(DEFAULT_MSG);
  const [edited, setEdited] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const set = <K extends keyof MsgInput>(k: K) => (x: MsgInput[K]) => { setV((o) => ({ ...o, [k]: x })); setEdited(null); setEditing(false); };
  const written = useMemo(() => writeMessage(v), [v]);
  const text = edited ?? written;
  const kind = MSG_KINDS.find((k) => k.key === v.kind)!;
  const facts = v.kind !== "thanks";

  return (
    <div className="grid gap-6 pb-20 lg:grid-cols-[1fr_1fr] lg:pb-0">
      <ResultBar target="message-result" label="Your message" value="Ready to send" href="/shaadi?utm_source=invite-message&utm_content=result-bar" cta="Make an invite" />
      <div className="card grid content-start gap-6 rounded-3xl p-6 md:p-8">
        <Group label="What is it for?"><Choices options={MSG_KINDS} value={v.kind} onChange={set("kind")} accent={ACCENT} tint={TINT} /></Group>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-plum">Language</p>
            <Segmented label="Language" options={MSG_LANGS} value={v.lang} onChange={set("lang")} accent={ACCENT} tint={TINT} />
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold text-plum">Tone</p>
            <Segmented label="Tone" options={MSG_TONES} value={v.tone} onChange={set("tone")} accent={ACCENT} tint={TINT} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={kind.couple ? "First name" : "Your name or family"}><TextBox value={v.a} onChange={set("a")} placeholder={kind.couple ? "Riya" : "The Sharmas"} max={60} /></Field>
          <Field label={kind.couple ? "Second name" : "And (optional)"}><TextBox value={v.b} onChange={set("b")} placeholder={kind.couple ? "Kabir" : ""} max={60} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Invited by (optional)" hint="Used in the traditional tone"><TextBox value={v.hosts} onChange={set("hosts")} placeholder="Mr. & Mrs. Sharma" max={120} /></Field>
          <Field label="Guest's name (optional)"><TextBox value={v.guest} onChange={set("guest")} placeholder="Verma uncle" max={60} /></Field>
        </div>
        {facts ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date"><TextBox type="date" value={v.date} onChange={set("date")} /></Field>
              <Field label="Time"><TextBox type="time" value={v.time} onChange={set("time")} /></Field>
            </div>
            <Field label="Venue"><TextBox value={v.venue} onChange={set("venue")} placeholder="Royal Lawn, Zirakpur" max={120} /></Field>
            <Field label="Link (optional)" hint="Your digital invite, or a Google Maps link"><TextBox value={v.link} onChange={set("link")} placeholder="https://" max={300} /></Field>
          </>
        ) : null}
      </div>

      <div id="message-result" className="scroll-mt-24 self-start rounded-3xl p-5 md:p-8 lg:sticky lg:top-28" style={{ background: "var(--plum)" }}>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/70">Your WhatsApp message</p>
        {editing ? (
          <textarea value={text} onChange={(e) => setEdited(e.target.value.slice(0, 3000))} rows={14} aria-label="Edit the message" className="mt-4 w-full rounded-2xl rounded-tl-sm bg-[#E7FBD9] p-4 text-[0.95rem] leading-relaxed text-charcoal outline-none focus:ring-2 focus:ring-marigold" />
        ) : (
          <p className="mt-4 whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm bg-[#E7FBD9] p-4 text-[0.95rem] leading-relaxed text-charcoal" lang={v.lang === "hi" ? "hi" : undefined} aria-live="polite">{bold(text)}</p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => shareOnWhatsApp(text)} className="rounded-full bg-marigold px-5 py-2.5 font-semibold text-plum transition-transform hover:-translate-y-0.5">Send on WhatsApp</button>
          <CopyButton text={text} dark big />
          <button type="button" onClick={() => { if (!editing) setEdited(text); setEditing((x) => !x); }} className="rounded-full px-4 py-2.5 font-semibold text-cream underline-offset-4 hover:underline">{editing ? "Done" : "Edit words"}</button>
        </div>
        <p className="mt-5 text-sm text-cream/75">
          Sending to a long guest list? The <SmartLink className="font-semibold text-marigold underline-offset-4 hover:underline" href="/planner/signup?utm_source=invite-message">wedding planner</SmartLink> puts each guest&rsquo;s name in and opens WhatsApp one by one.
        </p>
      </div>
    </div>
  );
}

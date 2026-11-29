"use client";
/**
 * HostBook → Booking emails: the host's private forwarding address, step-by-step Gmail setup (with Gmail's
 * confirmation code shown here when it arrives), and what happened to each Airbnb email HostBook received.
 */
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, Mail, RefreshCw } from "lucide-react";
import { api } from "../api";
import { useStore } from "../store";
import { Badge, Button, Card, Locked, PageHead, Select, fmtDay } from "../ui";
import { go } from "../App";

type LogRow = { id: string; at: number; subject: string; result: string; note: string; bookingId: string; needsListing: boolean; start: string; end: string; guestName: string };
type Status = { on: boolean; address: string; lastAt: number | null; gmail: { code: string; link: string; for: string; at: number } | null; log: LogRow[] };

const TONE: Record<string, "ok" | "warn" | "bad" | "plain" | "teal"> = { created: "ok", updated: "ok", cancelled: "warn", request: "teal", review: "bad", ignored: "plain" };
const LABEL: Record<string, string> = { created: "New booking", updated: "Details added", cancelled: "Cancelled", request: "Request", review: "Needs a look", ignored: "Skipped" };
const when = (t: number) => new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const FILTER = "from:(@airbnb.com) subject:(reservation OR booking OR request)";

export function EmailsScreen() {
  const s = useStore();
  const [st, setSt] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<Record<string, string>>({});
  const enabled = s.can("owner") && s.has("emailImport");
  const toast = s.toast;
  const load = useCallback(() => api<Status>("mail").then(setSt).catch((e: Error) => toast(e.message, "bad")), [toast]);
  useEffect(() => {
    if (!enabled) return;
    const first = setTimeout(load, 0);
    const t = setInterval(load, 20_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [enabled, load]);

  if (!s.can("owner")) return <><PageHead title="Booking emails" /><Card className="p-5 text-sm text-ink/70">Only the account owner can set up booking emails.</Card></>;
  if (!s.has("emailImport")) return <><PageHead title="Booking emails" sub="Airbnb's emails fill in guest count, price and payout" /><Locked feature="emailImport" /></>;
  if (!st) return <PageHead title="Booking emails" sub="Loading…" />;

  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); s.toast("Copied"); } catch { s.toast("Couldn't copy. Select it and copy by hand.", "bad"); } };
  const rotate = async () => {
    if (!confirm("Make a new address? The old one stops working, so you'll need to change the Gmail forwarding too.")) return;
    setBusy(true);
    try { setSt(await api<Status>("mail/rotate", { body: {} })); } catch (e) { s.toast((e as Error).message, "bad"); } finally { setBusy(false); }
  };
  const resolve = async (r: LogRow, body: Record<string, unknown>) => {
    try {
      await api("mail/resolve", { body: { id: r.id, ...body } });
      await Promise.all([load(), s.refresh()]);
      s.toast(body.dismiss ? "Dismissed" : "Booking updated");
    } catch (e) { s.toast((e as Error).message, "bad"); }
  };
  const listings = s.of("listing").filter((l) => !l.archived);

  return (
    <div>
      <PageHead title="Booking emails" sub="Forward Airbnb's emails here: HostBook fills in guest name, guest count, price, fees and payout." />

      <Card className="p-5">
        <p className="text-sm font-semibold">Your private forwarding address</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="min-w-0 break-all rounded-xl bg-mist px-3 py-2 text-sm">{st.address}</code>
          <Button size="sm" tone="soft" onClick={() => copy(st.address)}><Copy className="size-3.5" /> Copy</Button>
          <Button size="sm" tone="ghost" onClick={rotate} disabled={busy}><RefreshCw className="size-3.5" /> New address</Button>
        </div>
        <p className="mt-2 text-xs text-muted">
          {st.lastAt ? <><CheckCircle2 className="mr-1 inline size-3.5 text-leaf" />Last email received {when(st.lastAt)}</> : "No emails received yet."} Keep this address private: anyone who has it can send emails here.
        </p>
      </Card>

      {st.gmail && (
        <Card className="mt-3 border-teal/40 bg-mist/60 p-5">
          <p className="text-sm font-semibold">Gmail forwarding confirmation{st.gmail.for ? ` for ${st.gmail.for}` : ""}</p>
          {st.gmail.code && (
            <>
              <div className="mt-2 flex items-center gap-2">
                <code className="rounded-xl bg-white px-3 py-2 text-lg font-semibold tracking-wider">{st.gmail.code}</code>
                <Button size="sm" tone="soft" onClick={() => copy(st.gmail!.code)}><Copy className="size-3.5" /> Copy</Button>
              </div>
              <p className="mt-2 text-xs text-muted">Paste it in Gmail → Settings → Forwarding and POP/IMAP → Verify.</p>
            </>
          )}
          {st.gmail.link && (
            <>
              <a href={st.gmail.link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-teal px-4 py-2 text-sm font-semibold text-white">
                <CheckCircle2 className="size-4" /> Confirm in Gmail
              </a>
              <p className="mt-2 text-xs text-muted">Opens Google&apos;s page to allow forwarding to your HostBook address. Sign in to the Gmail account above if asked.</p>
            </>
          )}
        </Card>
      )}

      <Card className="mt-3 p-5">
        <p className="text-sm font-semibold">Set up Gmail (5 minutes, once)</p>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
          <li>On a computer, open Gmail → ⚙ → <b>See all settings</b> → <b>Forwarding and POP/IMAP</b> → <b>Add a forwarding address</b>, and paste the address above.</li>
          <li>Gmail sends a confirmation to that address. It shows up on this page within a minute: paste the code into Gmail and tap <b>Verify</b>, or tap <b>Confirm in Gmail</b>. Leave forwarding itself <b>off</b> (you only want Airbnb&apos;s emails).</li>
          <li>In Gmail&apos;s search box, paste <code className="break-all rounded bg-mist px-1">{FILTER}</code> <Button size="sm" tone="ghost" onClick={() => copy(FILTER)}><Copy className="size-3" /></Button>, open the search options (☰), tap <b>Create filter</b>, tick <b>Forward it to</b>, pick your HostBook address, and create the filter.</li>
          <li>Done. New, changed and cancelled Airbnb bookings now fill themselves in. To test, open an old Airbnb confirmation email and forward it to the address above.</li>
        </ol>
        <p className="mt-3 text-xs text-muted">Outlook: Settings → Mail → Rules → Add new rule: from contains &quot;airbnb.com&quot; → Forward to your HostBook address.</p>
      </Card>

      <h2 className="mb-2 mt-6 font-semibold">Recent emails</h2>
      {st.log.length ? (
        <div className="grid gap-2">
          {st.log.map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold"><Mail className="mr-1 inline size-3.5 text-muted" />{r.subject || "(no subject)"}</p>
                  <p className="text-xs text-muted">{when(r.at)} · {r.note}</p>
                </div>
                <Badge tone={TONE[r.result] ?? "plain"}>{LABEL[r.result] ?? r.result}</Badge>
              </div>
              {r.bookingId && r.result !== "review" ? <button className="mt-2 text-xs font-semibold text-teal underline" onClick={() => go(`booking/${r.bookingId}`)}>Open booking</button> : null}
              {r.result === "review" && r.needsListing ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs">{[r.guestName, r.start && r.end ? `${fmtDay(r.start)} – ${fmtDay(r.end)}` : ""].filter(Boolean).join(" · ")}</span>
                  <Select className="w-48" value={pick[r.id] ?? ""} onChange={(e) => setPick((p) => ({ ...p, [r.id]: e.target.value }))} options={[{ value: "", label: "Pick the listing…" }, ...listings.map((l) => ({ value: l.id, label: String(l.name) }))]} />
                  <Button size="sm" onClick={() => resolve(r, { listingId: pick[r.id] || undefined })}>Apply</Button>
                  <Button size="sm" tone="ghost" onClick={() => resolve(r, { dismiss: true })}>Dismiss</Button>
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      ) : <Card className="p-5 text-sm text-ink/70">Nothing yet. Forward an Airbnb booking email to test it.</Card>}
      <p className="mt-3 text-xs text-muted">HostBook keeps only the booking details it reads, and this list for 30 days. Emails that aren&apos;t from Airbnb are skipped.</p>
    </div>
  );
}

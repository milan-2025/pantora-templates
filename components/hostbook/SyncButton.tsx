"use client";
/**
 * "Sync" for Airbnb / Booking.com calendars, with when it last ran. Shown on Today, Bookings, Calendar and in the
 * listing editor. Calendars also sync every 5 minutes on the server, and catch up when the app opens.
 */
import { useEffect, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { api } from "./api";
import { useStore } from "./store";
import { Button, cx } from "./ui";

export const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} hr ago` : `${Math.round(h / 24)} day${h < 36 ? "" : "s"} ago`;
};

export function SyncButton({ className, compact = false }: { className?: string; compact?: boolean }) {
  const s = useStore();
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);
  const status = s.me.sync;
  const hasFeeds = s.of("listing").some((l) => !l.archived && Array.isArray(l.ical) && l.ical.length > 0);

  // The server started a catch-up sync when the app opened: pick up its bookings once it's had time to finish.
  useEffect(() => {
    if (!status?.running) return;
    const t = setTimeout(() => { s.refresh().catch(() => null); s.reloadMe().catch(() => null); }, 25_000);
    return () => clearTimeout(t);
  }, [status?.running]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);

  if (!s.has("ical") || !s.can("bookings") || !hasFeeds) return null;

  const sync = async () => {
    setBusy(true);
    try {
      const x = await api<{ added: number; updated: number; cancelled: number; errors: string[] }>("sync", { body: {} });
      await Promise.all([s.refresh(), s.reloadMe()]);
      s.toast(`Synced: ${x.added} new, ${x.updated} changed${x.cancelled ? `, ${x.cancelled} cancelled` : ""}${x.errors.length ? `. ${x.errors.length} calendar link(s) failed` : ""}`, x.errors.length ? "bad" : "ok");
    } catch (e) { s.toast((e as Error).message, "bad"); } finally { setBusy(false); }
  };
  const failed = status?.errors?.length ?? 0;
  return (
    <div className={cx("flex items-center gap-2", className)}>
      {!compact && (
        <span className={cx("text-xs", failed ? "text-rust" : "text-muted")} title={failed ? status!.errors.join("\n") : undefined}>
          {failed ? <AlertTriangle className="mr-1 inline size-3.5" /> : null}
          {busy || status?.running ? "Syncing…" : status?.at ? `Synced ${ago(status.at)}` : "Not synced yet"}
          {failed ? ` · ${failed} link${failed === 1 ? "" : "s"} failed` : ""}
        </span>
      )}
      <Button tone="soft" size={compact ? "sm" : "md"} onClick={sync} disabled={busy}>
        <RefreshCw className={cx("size-4", busy && "animate-spin")} /> Sync now
      </Button>
    </div>
  );
}

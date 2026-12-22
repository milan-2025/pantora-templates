import type { Metadata } from "next";
import { RsvpForm, type RsvpEvent } from "@/components/pdfInvite/RsvpForm";
import { getPayloadClient } from "@/lib/cms/queries";
import { artOf, sortEvents, whenOf } from "@/lib/pdfInvite/design";
import { calendarUrl, directionsUrl } from "@/lib/pdfInvite/links";
import { loadGuestPdf } from "@/lib/pdfInvite/server";
import { siteUrl } from "@/lib/structuredData";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string; guest?: string[] }>; searchParams: Promise<{ preview?: string | string[] }> };
const load = async ({ params, searchParams }: Props) => {
  const [{ slug, guest }, { preview }] = await Promise.all([params, searchParams]);
  return loadGuestPdf(await getPayloadClient(), slug, guest?.[0], typeof preview === "string" ? preview : null);
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const p = await load(props);
  return { title: p ? `${p.preview ? "Preview" : "RSVP"} · ${p.couple}` : "RSVP", robots: { index: false, follow: false } };
}

const weekday = (d?: string) => (d ? new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(new Date(`${d.slice(0, 10)}T00:00:00Z`)) : "");

/** Where "Tap to RSVP" on a PDF invite goes: /rsvp/<link>/<family>. Replies go to the couple's invite and their planner. */
export default async function RsvpPage(props: Props) {
  const p = await load(props);
  if (!p) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-2 px-6 text-center">
        <h1 className="font-display text-3xl text-plum">This invitation isn’t open</h1>
        <p className="text-muted">It may not be ready yet, or the wedding has passed. Please ask the couple for their latest invitation.</p>
      </main>
    );
  }
  const site = siteUrl(), slug = String(p.invite.slug);
  const events: RsvpEvent[] = sortEvents(p.events, p.state.evm === true).filter((e) => String(e.n ?? "").trim()).map((e) => {
    const w = whenOf(e);
    return {
      name: String(e.n).trim(), when: w ? [`${weekday(e.d)} ${w.day} ${w.month}`, w.time].filter(Boolean).join(", ") : "", where: (e.pdf?.v?.trim() || String(e.v ?? "")).replace(/\s*:\s*\n/g, ", ").replace(/\s*\n\s*/g, " "),
      dir: directionsUrl(e), cal: w ? calendarUrl(site, slug, p.guestSlug, e, "", p.preview) : "",
    };
  });
  return <RsvpForm preview={Boolean(p.preview)} slug={slug} guest={p.guestSlug} family={p.guest?.n ?? ""} bride={p.names.b} groom={p.names.g} by={p.cfg.by} art={artOf("ceremony", p.cfg)} events={events} />;
}

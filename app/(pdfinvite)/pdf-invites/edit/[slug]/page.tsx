import type { Metadata } from "next";
import { Maker } from "@/components/pdfInvite/Maker";
import { sampleInvite } from "@/lib/pdfInvite/sample";
import { siteUrl } from "@/lib/structuredData";

export const metadata: Metadata = { title: "Edit your PDF wedding invite", robots: { index: false }, referrer: "no-referrer" };

/** The invite's private key is in the address after #, which browsers never send to a server. */
export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  return <Maker slug={(await params).slug} sample={sampleInvite()} site={siteUrl()} />;
}

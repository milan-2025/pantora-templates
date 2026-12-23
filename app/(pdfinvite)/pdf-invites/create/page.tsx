import type { Metadata } from "next";
import { Maker } from "@/components/pdfInvite/Maker";
import { sampleInvite } from "@/lib/pdfInvite/sample";
import { siteUrl } from "@/lib/structuredData";

export const revalidate = 86400;
export const metadata: Metadata = { title: "Make your PDF wedding invite", robots: { index: false } };

export default function CreatePage() {
  return <Maker sample={sampleInvite()} site={siteUrl()} />;
}

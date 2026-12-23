import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getPayloadClient } from "@/lib/cms/queries";
import { getPublicSite } from "@/lib/hostbook/server";
import { fitDescription } from "@/lib/metaText";
import { SITE_PATH, listingIdFromPath, listingPath } from "@/lib/hostbook/site";
import { cld, siteName } from "@/components/hostbook/site/SiteParts";
import { ListingView } from "@/components/hostbook/site/ListingView";

export const revalidate = 60;

type Args = { params: Promise<{ slug: string; listing: string }> };

async function load(args: Args) {
  const { slug, listing } = await args.params;
  const s = await getPublicSite(await getPayloadClient(), slug);
  const l = s?.listings.find((x) => x.id === listingIdFromPath(listing));
  return s && l ? { s, l, path: listing } : null;
}

export async function generateMetadata(args: Args): Promise<Metadata> {
  const d = await load(args);
  if (!d) return { title: "Not found", robots: { index: false } };
  const { s, l } = d;
  const title = `${l.name} | ${siteName(s)}`;
  const description = fitDescription(l.headline || l.description, `Book ${l.name} directly with the host on WhatsApp.`);
  // A listing with no photos of its own shares the site's cover, or another listing's photo.
  const image = l.photos[0] || s.site.heroUrl || s.listings.find((x) => x.photos[0])?.photos[0];
  const url = `${SITE_PATH}/${s.slug}/${listingPath(l)}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", siteName: siteName(s), ...(image ? { images: [{ url: cld(image, 1200) }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary" },
  };
}

/** One place on a host's booking website: Airbnb-style photos, details, rules, map, free dates and the WhatsApp enquiry box. */
export default async function HostListing(args: Args) {
  const d = await load(args);
  if (!d) notFound();
  const { s, l, path } = d;
  const canonical = listingPath(l);
  if (path !== canonical) permanentRedirect(`${SITE_PATH}/${s.slug}/${canonical}`); // renamed listings keep working
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  return <ListingView s={s} l={l} url={`${site}${SITE_PATH}/${s.slug}/${canonical}`} />;
}

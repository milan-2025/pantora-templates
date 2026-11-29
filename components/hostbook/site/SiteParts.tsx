/* eslint-disable @next/next/no-img-element -- photos are Cloudinary URLs already resized by cld() */
import Link from "next/link";
import { AtSign, BedDouble, Bath, Users, MapPin, MessageCircle } from "lucide-react";
import type { PublicSite } from "@/lib/hostbook/server";
import { SITE_PATH, listingPath, type PublicListing } from "@/lib/hostbook/site";
import { CardCarousel, type Photo, type RoomInfo } from "@/components/stays/Gallery";

/** A Cloudinary photo resized for the screen (automatic format and quality). */
export const cld = (url: string, w: number) => url.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_limit,w_${w}/`);

/** A photo cropped to a box (for grids and cards). */
export const cldFill = (url: string, w: number, h: number) => url.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_fill,w_${w},h_${h}/`);
const srcSet = (url: string) => [480, 800, 1200, 1600].map((w) => `${cld(url, w)} ${w}w`).join(", ");

/** The listing's photos in the shape the Stays gallery and photo tour use. */
export function galleryPhotos(l: PublicListing): Photo[] {
  const room = new Map(l.rooms.map((r) => [r.id, r.name]));
  return l.gallery.map((g, i) => ({
    id: String(i), src: cld(g.url, 1400), thumb: cldFill(g.url, 600, 450), srcSet: srcSet(g.url), caption: g.caption, width: null, height: null,
    roomId: g.roomId || null, room: room.get(g.roomId) || undefined,
  }));
}
export const roomInfos = (l: PublicListing): RoomInfo[] => l.rooms.map((r) => ({ id: r.id, name: r.name, description: r.description, amenities: [] }));
/** Videos for the Stays player: web-friendly encode, and a still from 1 s in as the poster. */
export const galleryVideos = (l: PublicListing) =>
  l.videos.map((v, i) => {
    const still = v.url.replace("/video/upload/", "/video/upload/so_1,f_auto,q_auto,c_limit,w_900/").replace(/\.\w+$/, ".jpg");
    return { id: `v${i}`, src: v.url.replace("/video/upload/", "/video/upload/q_auto,vc_auto,c_limit,w_1280/"), thumb: still, poster: still, caption: v.caption };
  });

export const siteName = (s: PublicSite) => s.site.title || s.business || "Our stays";

export function SiteHeader({ s }: { s: PublicSite }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-sand/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link href={`${SITE_PATH}/${s.slug}`} className="flex min-w-0 items-center gap-2 font-serif text-xl">
          {s.logoUrl ? <img src={s.logoUrl} alt="" className="size-8 rounded-lg object-cover" /> : null}
          <span className="truncate">{siteName(s)}</span>
        </Link>
        <a
          href={`https://wa.me/${s.site.whatsapp}?text=${encodeURIComponent(`Hi ${siteName(s)}! I have a question about a stay.`)}`}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-teal px-4 py-2 text-sm font-semibold text-sand"
        >
          <MessageCircle className="size-4" /> WhatsApp
        </a>
      </div>
    </header>
  );
}

export function Facts({ l, className = "" }: { l: PublicListing; className?: string }) {
  const facts = [
    l.maxGuests ? { icon: Users, text: `${l.maxGuests} guest${l.maxGuests === 1 ? "" : "s"}` } : null,
    l.bedrooms ? { icon: BedDouble, text: `${l.bedrooms} bedroom${l.bedrooms === 1 ? "" : "s"}` } : null,
    l.bathrooms ? { icon: Bath, text: `${l.bathrooms} bathroom${l.bathrooms === 1 ? "" : "s"}` } : null,
    l.area || l.city ? { icon: MapPin, text: [l.area, l.city].filter(Boolean).join(", ") } : null,
  ].filter(Boolean) as { icon: typeof Users; text: string }[];
  if (!facts.length) return null;
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted ${className}`}>
      {facts.map((f) => (
        <li key={f.text} className="inline-flex items-center gap-1.5">
          <f.icon className="size-4" /> {f.text}
        </li>
      ))}
    </ul>
  );
}

export const priceText = (l: PublicListing) => (l.price ? `₹${l.price.toLocaleString("en-IN")}` : "");

export function ListingCard({ s, l, priority = false }: { s: PublicSite; l: PublicListing; priority?: boolean }) {
  const href = `${SITE_PATH}/${s.slug}/${listingPath(l)}`;
  return (
    <div className="group overflow-hidden rounded-3xl border border-line bg-white shadow-sm transition-shadow hover:shadow-md">
      {l.photos.length ? (
        <div className="[&>div]:rounded-none">
          <CardCarousel images={l.photos.slice(0, 8).map((p, i) => ({ src: cldFill(p, 800, 600), alt: i ? `${l.name}, photo ${i + 1}` : l.name }))} href={href} title={l.name} priority={priority} />
        </div>
      ) : <div className="aspect-[4/3] bg-mist" />}
      <Link href={href} className="block p-5">
        <h3 className="font-serif text-2xl leading-snug">{l.name}</h3>
        {l.headline ? <p className="mt-1 text-sm text-muted">{l.headline}</p> : null}
        <Facts l={l} className="mt-3" />
        <p className="mt-4 flex items-baseline justify-between gap-2">
          {l.price ? (
            <span>
              <b className="text-lg">{priceText(l)}</b> <span className="text-sm text-muted">/ night</span>
            </span>
          ) : (
            <span className="text-sm text-muted">Ask for the price</span>
          )}
          <span className="text-sm font-semibold text-teal group-hover:underline">See dates →</span>
        </p>
      </Link>
    </div>
  );
}

export function SiteFooter({ s }: { s: PublicSite }) {
  return (
    <footer className="mt-16 border-t border-line bg-white/60">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>© {new Date().getFullYear()} {siteName(s)}</span>
          {s.site.instagram ? (
            <a href={`https://instagram.com/${s.site.instagram}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-ink">
              <AtSign className="size-4" /> @{s.site.instagram}
            </a>
          ) : null}
          <a href={`https://wa.me/${s.site.whatsapp}`} className="hover:text-ink">
            WhatsApp +{s.site.whatsapp}
          </a>
        </div>
        {!s.branded ? (
          <Link href="/hostbook?utm_source=host-site&utm_medium=footer" className="hover:text-ink">
            Booking website made with <b className="text-teal">HostBook</b>
          </Link>
        ) : null}
      </div>
    </footer>
  );
}

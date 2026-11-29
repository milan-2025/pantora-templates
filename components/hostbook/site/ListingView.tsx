import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import type { PublicSite } from "@/lib/hostbook/server";
import { POLICY_TEXT, POLICY_YESNO, SITE_PATH } from "@/lib/hostbook/site";
import { Facts, SiteFooter, SiteHeader, cld, galleryPhotos, galleryVideos, roomInfos, siteName } from "./SiteParts";
import { BookBox } from "./BookBox";
import { ListingMap } from "./ListingMap";
import { Gallery, RoomCards, ShareButton, Videos } from "@/components/stays/Gallery";

type L = PublicSite["listings"][number];

const jsonLd = (s: PublicSite, l: L, url: string) => ({
  "@context": "https://schema.org",
  "@type": "LodgingBusiness",
  name: l.name,
  description: l.headline || l.description.slice(0, 300) || undefined,
  url,
  image: l.photos.slice(0, 5).map((p) => cld(p, 1200)),
  address: { "@type": "PostalAddress", addressLocality: l.city || s.city || undefined, addressCountry: "IN" },
  ...(l.map?.exact ? { geo: { "@type": "GeoCoordinates", latitude: l.map.lat, longitude: l.map.lng } } : {}),
  ...(l.price ? { priceRange: `₹${l.price.toLocaleString("en-IN")} per night` } : {}),
  ...(l.amenities.length ? { amenityFeature: l.amenities.map((a) => ({ "@type": "LocationFeatureSpecification", name: a, value: true })) } : {}),
});

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** The guest page for one listing (/h/<name>/<listing>), laid out like a Pandora Stays property page. */
export function ListingView({ s, l, url }: { s: PublicSite; l: L; url: string }) {
  const photos = galleryPhotos(l);
  const rooms = roomInfos(l);
  const videos = galleryVideos(l);

  const space = ([
    ["Guests", l.maxGuests ? `Up to ${l.maxGuests}` : ""],
    ["Bedrooms", l.bedrooms ? String(l.bedrooms) : ""],
    ["Beds", l.beds ? String(l.beds) : ""],
    ["Bed layout", l.bedConfig],
    ["Bathrooms", l.bathrooms ? String(l.bathrooms) : ""],
  ] as [string, string][]).filter(([, v]) => v);
  const rules = ([
    ["Check-in", l.checkIn],
    ["Check-out", l.checkOut],
    ...POLICY_TEXT.map((p) => [p.label, l.policies[p.key]]),
    ...POLICY_YESNO.map((p) => [p.label, l.policies[p.key] === "yes" ? "Yes" : l.policies[p.key] === "no" ? "No" : ""]),
  ] as [string, string][]).filter(([, v]) => v);
  const place = [l.area, l.city || s.city].filter(Boolean).join(", ");

  return (
    <div className="min-h-dvh bg-sand pb-24 text-ink lg:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(s, l, url)).replace(/</g, "\\u003c") }} />
      <SiteHeader s={s} />
      <main className="mx-auto max-w-6xl px-4 pt-6">
        <p className="text-sm text-muted">
          <Link href={`${SITE_PATH}/${s.slug}`} className="hover:text-ink">{siteName(s)}</Link> › {l.name}
        </p>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-serif text-3xl leading-tight md:text-5xl">{l.name}</h1>
            {l.headline ? <p className="mt-2 text-lg text-muted">{l.headline}</p> : null}
            <Facts l={l} className="mt-3" />
          </div>
          <ShareButton title={l.name} url={url} />
        </div>

        <div className="mt-6">
          <Gallery photos={photos} rooms={rooms} title={l.name} />
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 divide-y divide-line [&>section]:py-8 [&>section:first-child]:pt-0">
            {l.highlights.length ? (
              <section>
                <h2 className="font-serif text-2xl">What makes it special</h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {l.highlights.map((h) => (
                    <li key={h} className="flex gap-3 rounded-2xl bg-white p-4"><Sparkles className="mt-0.5 size-5 shrink-0 text-teal" /> <span>{h}</span></li>
                  ))}
                </ul>
              </section>
            ) : null}

            {l.description ? (
              <section>
                <h2 className="font-serif text-2xl">About this place</h2>
                <p className="mt-3 whitespace-pre-line leading-relaxed">{l.description}</p>
              </section>
            ) : null}

            {rooms.length ? (
              <section>
                <RoomCards photos={photos} rooms={rooms} title={l.name} />
              </section>
            ) : null}

            {space.length ? (
              <section>
                <h2 className="font-serif text-2xl">Rooms and space</h2>
                <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {space.map(([k, v]) => (
                    <div key={k} className="rounded-2xl bg-white p-4"><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 font-semibold">{v}</dd></div>
                  ))}
                </dl>
              </section>
            ) : null}

            {l.amenities.length ? (
              <section>
                <h2 className="font-serif text-2xl">What this place offers</h2>
                <ul className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  {l.amenities.map((a) => (
                    <li key={a} className="flex items-center gap-2"><Check className="size-4 text-teal" /> {a}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            {videos.length ? (
              <section>
                <h2 className="font-serif text-2xl">{videos.length === 1 ? "Video" : "Videos"}</h2>
                <div className="mt-4"><Videos videos={videos} /></div>
              </section>
            ) : null}

            {rules.length || l.rules ? (
              <section>
                <h2 className="font-serif text-2xl">House rules</h2>
                {rules.length ? (
                  <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                    {rules.map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3 border-b border-line py-2"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
                    ))}
                  </dl>
                ) : null}
                {l.rules ? <p className="mt-4 whitespace-pre-line text-sm leading-relaxed">{l.rules}</p> : null}
              </section>
            ) : null}

            {l.map || place ? (
              <section>
                <h2 className="font-serif text-2xl">Where you&apos;ll be</h2>
                {place ? <p className="mt-2 text-muted">{place}</p> : null}
                {l.map ? (
                  <div className="mt-4">
                    <ListingMap lat={l.map.lat} lng={l.map.lng} exact={l.map.exact} title={l.name} />
                    <p className="mt-2 text-xs text-muted">{l.map.exact ? "The host shares directions when you book." : "The circle shows the area. The host shares the exact address when you book."}</p>
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>

          <div className="lg:sticky lg:top-20 lg:self-start">
            <BookBox slug={s.slug} listingId={l.id} listing={l.name} site={siteName(s)} whatsapp={s.site.whatsapp} busy={l.busy} price={l.price} priceWeekend={l.priceWeekend} maxGuests={l.maxGuests} url={url} />
          </div>
        </div>
      </main>

      {/* phones: price and a jump to the booking box, always in reach */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="min-w-0">
            {l.price ? <p><b className="text-lg">₹{l.price.toLocaleString("en-IN")}</b> <span className="text-sm text-muted">/ night</span></p> : <p className="font-semibold">Ask for the price</p>}
            <p className="truncate text-xs text-muted">{[l.maxGuests ? plural(l.maxGuests, "guest") : "", l.bedrooms ? plural(l.bedrooms, "bedroom") : ""].filter(Boolean).join(" · ") || "Book directly with the host"}</p>
          </div>
          <a href="#book" className="shrink-0 rounded-full bg-teal px-5 py-3 text-sm font-semibold text-sand">Check dates</a>
        </div>
      </div>
      <SiteFooter s={s} />
    </div>
  );
}

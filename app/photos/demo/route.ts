import { galleryHtml } from "@/lib/photos/pages/gallery";
import { SAMPLE_ALBUMS, SAMPLE_PHOTOS, sampleFull, sampleThumb } from "@/lib/photos/samples";

/** /photos/demo: a sample guest gallery with sample photos, so couples see what their guests will see. Needs no database. */
export function GET(req: Request) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
  const html = galleryHtml({
    slug: "demo",
    names: "Aditi & Kabir",
    dateText: "12 February 2027",
    cover: `${site}${sampleFull(SAMPLE_PHOTOS.find((p) => p.file === "mandap-garden")!)}`,
    site,
    demo: {
      names: "Aditi & Kabir",
      message: "Thank you for dancing, laughing and blessing us through every function. Here are the moments we never want to forget.",
      cover: sampleFull(SAMPLE_PHOTOS.find((p) => p.file === "mandap-drapes")!),
      albums: SAMPLE_ALBUMS,
      items: SAMPLE_PHOTOS.map((p, i) => ({ i: `s${i}`, k: "photo", a: p.album, t: sampleThumb(p), d: sampleFull(p), w: p.w, h: p.h })),
    },
  });
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=3600" } });
}

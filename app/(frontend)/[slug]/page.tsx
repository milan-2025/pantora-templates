import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPageBySlug, getPayloadClient, getProductBySlug, getSettings } from "@/lib/cms/queries";
import { seoMetadata } from "@/lib/cms/seo";
import { RenderBlocks } from "@/components/blocks/RenderBlocks";
import { SiteShell } from "@/components/SiteShell";
import { ProductLanding } from "@/components/landing/ProductLanding";
import { JsonLd } from "@/components/JsonLd";
import { pageDescription } from "@/lib/cms/pageText";
import { breadcrumbJsonLd } from "@/lib/structuredData";
import { productPath, productSlugForPath } from "@/lib/siteLinks";

export const revalidate = 300;

type Args = { params: Promise<{ slug: string }> };

/** Pre-render every published product and page; new ones are rendered on first visit and then cached. */
export async function generateStaticParams() {
  const payload = await getPayloadClient();
  const published = { _status: { equals: "published" } } as const;
  const [products, pages] = await Promise.all([
    payload.find({ collection: "products", where: published, limit: 200, depth: 0, select: { slug: true } }),
    payload.find({ collection: "pages", where: published, limit: 500, depth: 0, select: { slug: true } }),
  ]);
  return [
    ...products.docs.filter((d) => d.slug).map((d) => ({ slug: productPath(d.slug!).slice(1) })),
    ...pages.docs.map((d) => ({ slug: d.slug })).filter((p) => p.slug && p.slug !== "home"),
  ];
}

/**
 * pandoratemplates.com/<slug>
 *   → a Product's animated sales page (e.g. /wedding-planner-spreadsheet, see PRODUCT_PATHS), or
 *   → a Page built from blocks in the admin (e.g. /ultimateweddingplanner, /terms).
 */
export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(productSlugForPath(slug));
  if (product) return seoMetadata(product.seo, { title: product.name, description: product.tagline, path: productPath(product.slug) });
  const page = await getPageBySlug(slug);
  if (page) return seoMetadata(page.seo, { title: page.title, description: pageDescription(page.layout), path: `/${page.slug}` });
  return {};
}

export default async function SlugPage({ params }: Args) {
  const { slug } = await params;
  if (slug === "home") notFound(); // the home page lives at "/"

  const [product, settings] = await Promise.all([getProductBySlug(productSlugForPath(slug)), getSettings()]);
  if (product) return <ProductLanding product={product} settings={settings} />;

  const page = await getPageBySlug(slug);
  if (!page) notFound();

  // A page that is entirely the owner's own design (e.g. pasted HTML) can drop the site menu & footer.
  if (page.hideHeaderFooter) return <RenderBlocks blocks={page.layout} settings={settings} title={page.title} />;

  return (
    <SiteShell>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: page.title, path: `/${page.slug}` },
        ])}
      />
      <RenderBlocks blocks={page.layout} settings={settings} title={page.title} />
    </SiteShell>
  );
}

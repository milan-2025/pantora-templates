import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components/SiteShell";
import { JsonLd } from "@/components/JsonLd";
import { LinkCards } from "@/components/sections/LinkCards";
import { CategoryTiles } from "@/components/sections/CategoryTiles";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { SmartLink } from "@/components/ui/SmartLink";
import { getCatalogue } from "@/lib/cms/queries";
import { DEFAULT_SHARE_IMAGE } from "@/lib/cms/seo";
import { categoryByKey, type CategoryKey } from "@/lib/siteLinks";
import { breadcrumbJsonLd, siteUrl } from "@/lib/structuredData";

/** Search and share details for a category page (/weddings, /self-improvement, /business, /hospitality). */
export function categoryMetadata(key: CategoryKey): Metadata {
  const c = categoryByKey(key)!;
  const title = `${c.label}: apps and templates`;
  return {
    title,
    description: c.description,
    alternates: { canonical: c.url },
    openGraph: { title, description: c.description, url: c.url, images: [DEFAULT_SHARE_IMAGE] },
    twitter: { card: "summary_large_image" },
  };
}

/**
 * A category's page: its apps, then its templates, then the other categories. Everything on it comes from the
 * link map (lib/siteLinks.ts) and the products in the admin, so a new product appears here by itself.
 */
export async function CategoryPage({ categoryKey }: { categoryKey: CategoryKey }) {
  const catalogue = await getCatalogue();
  const group = catalogue.find((g) => g.category.key === categoryKey);
  if (!group) notFound();
  const { category: c, apps, templates, tools } = group;
  const accent = { color: c.accent, tint: c.tint };
  const all = [...apps, ...templates, ...tools];

  return (
    <SiteShell cta={apps[0] ? { label: apps[0].cta, url: apps[0].url } : undefined}>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: c.label, path: c.url },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: c.label,
          itemListElement: all.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.title, url: `${siteUrl()}${item.url}` })),
        }}
      />
      <section className="px-4 pb-8 pt-24 md:pb-12 md:pt-36" style={{ background: `linear-gradient(180deg, ${c.tint} 0%, var(--cream) 100%)` }}>
        <div className="mx-auto max-w-3xl text-center">
          <span className="mx-auto mb-5 hidden size-14 place-items-center rounded-2xl bg-paper shadow-sm md:grid" style={{ color: c.accent }}>
            <FeatureIcon name={c.icon} className="size-7" />
          </span>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] md:mb-3" style={{ color: c.accent }}>
            {c.tagline}
          </p>
          <h1 className="font-display text-4xl leading-tight md:text-6xl">{c.label}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-base text-charcoal/75 md:mt-5 md:text-lg">{c.description}</p>
          {c.hub ? (
            <SmartLink
              href={c.hub.url}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-paper px-5 py-2.5 text-sm font-semibold shadow-soft ring-1 ring-plum/5 transition-all hover:-translate-y-0.5 hover:shadow-lift"
              style={{ color: c.accent }}
            >
              {c.hub.label}
              {tools.length ? <span className="rounded-full px-2 py-0.5 text-xs" style={{ background: c.tint }}>{tools.length} free tools</span> : null}
              <span aria-hidden>→</span>
            </SmartLink>
          ) : null}
        </div>
      </section>
      {/* The apps sit right under the heading, so the first screen already shows what each one is, what it costs and where to start. */}
      <section id="apps" className="scroll-mt-16 px-4 pb-16 md:pb-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="sr-only">{apps.length === 1 ? "The app" : "Apps"}</h2>
          <div className={`grid gap-5 sm:grid-cols-2 ${apps.length > 2 ? "lg:grid-cols-3" : "mx-auto max-w-4xl"}`}>
            {apps.map((a, i) => (
              <SmartLink key={a.url} href={a.url} className="card group flex h-full min-w-0 flex-col overflow-hidden rounded-3xl transition-shadow hover:shadow-lift">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={a.shot}
                  alt={`${a.title}: a look at the app`}
                  width={1200}
                  height={630}
                  loading={i < 2 ? "eager" : "lazy"}
                  decoding="async"
                  className="aspect-[40/21] w-full border-b border-plum/5 object-cover object-top"
                />
                <div className="flex flex-1 flex-col p-5 md:p-6">
                  <h3 className="font-display text-2xl leading-snug">{a.title}</h3>
                  <p className="mt-2 inline-flex w-fit rounded-full px-3 py-1 text-sm font-semibold" style={{ background: c.tint, color: c.accent }}>
                    {a.offer}
                  </p>
                  <p className="mt-3 flex-1 text-charcoal/70">{a.text}</p>
                  <span className="mt-5 inline-flex w-fit items-center gap-1 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition-transform group-hover:translate-x-1" style={{ background: c.accent }}>
                    {a.cta} <span aria-hidden>→</span>
                  </span>
                </div>
              </SmartLink>
            ))}
          </div>
        </div>
      </section>
      <LinkCards
        id="templates"
        eyebrow="Templates"
        heading="Ready-made sheets"
        text="Buy once and keep it: Excel and Google Sheets files with the formulas already built in."
        cards={templates.map((t) => ({ title: t.title, text: t.text, url: t.url, cta: t.cta, icon: t.icon, image: t.image }))}
        tone="sand"
        accent={accent}
      />
      <LinkCards
        id="free-tools"
        eyebrow="Free tools"
        heading="Free calculators"
        text="No sign-up: put in your numbers and get the answer straight away."
        cards={tools.map((t) => ({ title: t.title, text: t.text, url: t.url, cta: t.cta, icon: t.icon }))}
        accent={accent}
      />
      <CategoryTiles
        id="more"
        eyebrow="More from Pandora Templates"
        heading="Other categories"
        groups={catalogue.filter((g) => g.category.key !== categoryKey)}
      />
    </SiteShell>
  );
}

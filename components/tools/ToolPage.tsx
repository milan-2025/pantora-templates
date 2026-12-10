import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/SiteShell";
import { JsonLd } from "@/components/JsonLd";
import { FAQ } from "@/components/sections/FAQ";
import { LinkCards } from "@/components/sections/LinkCards";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { SmartLink } from "@/components/ui/SmartLink";
import { DEFAULT_SHARE_IMAGE } from "@/lib/cms/seo";
import { FREE_TOOLS, categoryByKey, relatedLandingPages, type FreeTool } from "@/lib/siteLinks";
import { breadcrumbJsonLd, siteUrl } from "@/lib/structuredData";

const tool = (key: FreeTool["key"]) => FREE_TOOLS.find((t) => t.key === key)!;

/** Search and share details for a free calculator page. */
export function toolMetadata(key: FreeTool["key"], title: string): Metadata {
  const t = tool(key);
  return {
    title,
    description: t.description,
    alternates: { canonical: t.url },
    openGraph: { title, description: t.description, url: t.url, images: [DEFAULT_SHARE_IMAGE] },
    twitter: { card: "summary_large_image" },
  };
}

/** A free calculator's page: heading, the calculator, a short guide, FAQ, the category's other free tools and its apps. */
export function ToolPage({
  toolKey, eyebrow, heading, intro, children, guide, faq, appCategory = "FinanceApplication",
}: {
  toolKey: FreeTool["key"];
  eyebrow: string;
  heading: string;
  intro: string;
  children: ReactNode;
  guide: { title: string; text: string }[];
  faq: { question: string; answer: string }[];
  /** schema.org applicationCategory: a money calculator by default. */
  appCategory?: string;
}) {
  const t = tool(toolKey);
  const c = categoryByKey(t.category)!;
  const siblings = FREE_TOOLS.filter((x) => x.category === t.category && x.key !== t.key);
  // The header button leads to the app this calculator belongs with, instead of the site-wide button.
  const cta = t.category === "weddings"
    ? { label: "Plan my wedding free", url: `/planner/signup?utm_source=${t.key}&utm_content=header` }
    : t.category === "hospitality"
      ? { label: "Try HostBook free", url: `/hostbook?utm_source=${t.key}&utm_content=header` }
      : undefined;
  return (
    <SiteShell cta={cta}>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: c.label, path: c.url },
          { name: t.label, path: t.url },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: t.label,
          url: `${siteUrl()}${t.url}`,
          description: t.description,
          applicationCategory: appCategory,
          operatingSystem: "Web",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: 0, priceCurrency: "INR" },
          publisher: { "@type": "Organization", name: "Pandora Templates", url: siteUrl() },
        }}
      />
      <section className="px-4 pb-10 pt-32 md:pt-40" style={{ background: `linear-gradient(180deg, ${c.tint} 0%, var(--cream) 100%)` }}>
        <div className="mx-auto max-w-3xl text-center">
          <span className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-paper shadow-sm" style={{ color: c.accent }}>
            <FeatureIcon name={t.icon} className="size-7" />
          </span>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: c.accent }}>
            {eyebrow}
          </p>
          <h1 className="font-display text-4xl leading-tight md:text-6xl">{heading}</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-charcoal/75">{intro}</p>
        </div>
      </section>
      <section className="px-4 pb-16">
        <div className="mx-auto max-w-6xl">{children}</div>
      </section>
      <section className="bg-sand px-4 py-16 md:py-20">
        <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
          {guide.map((g) => (
            <div key={g.title}>
              <h2 className="font-display text-2xl">{g.title}</h2>
              <p className="mt-2 text-charcoal/75">{g.text}</p>
            </div>
          ))}
        </div>
      </section>
      <FAQ eyebrow="Questions" heading="Good to know" items={faq} />
      {siblings.length ? (
        <section className="px-4 pb-4 pt-2" aria-labelledby="more-tools">
          <div className="mx-auto max-w-6xl rounded-3xl p-6 md:p-10" style={{ background: c.tint }}>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: c.accent }}>
                  Free · no sign-up
                </p>
                <h2 id="more-tools" className="font-display text-3xl md:text-4xl">
                  More free tools
                </h2>
              </div>
              {c.hub ? (
                <SmartLink href={c.hub.url} className="text-sm font-semibold underline-offset-4 hover:underline" style={{ color: c.accent }}>
                  {c.hub.label} →
                </SmartLink>
              ) : null}
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {siblings.map((x) => (
                <li key={x.key}>
                  <SmartLink href={x.url} className="group flex h-full items-center gap-3 rounded-2xl bg-paper p-4 shadow-soft transition-shadow hover:shadow-lift">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: c.tint, color: c.accent }}>
                      <FeatureIcon name={x.icon} className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1 font-semibold leading-snug text-plum">{x.label}</span>
                    <span className="text-charcoal/40 transition-transform group-hover:translate-x-1" aria-hidden>
                      →
                    </span>
                  </SmartLink>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
      <LinkCards
        eyebrow="Next step"
        heading="Do the rest in an app"
        cards={relatedLandingPages(t.category).map((p) => ({ title: p.label, text: p.description, url: p.url, cta: p.cta, icon: p.icon }))}
        accent={{ color: c.accent, tint: c.tint }}
      />
    </SiteShell>
  );
}

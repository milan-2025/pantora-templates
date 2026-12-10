import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { JsonLd } from "@/components/JsonLd";
import { FAQ } from "@/components/sections/FAQ";
import { LinkCards } from "@/components/sections/LinkCards";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { Reveal } from "@/components/ui/Reveal";
import { SmartLink } from "@/components/ui/SmartLink";
import { getCatalogue } from "@/lib/cms/queries";
import { DEFAULT_SHARE_IMAGE } from "@/lib/cms/seo";
import { categoryByKey } from "@/lib/siteLinks";
import { breadcrumbJsonLd, siteUrl } from "@/lib/structuredData";
import { APP_BADGES, STAGES, WEDDING_APPS, WEDDING_TOOLS, toolExamples } from "@/lib/tools/weddingHub";

export const revalidate = 300;

const c = categoryByKey("weddings")!;
const ACCENT = c.accent;
const TINT = c.tint;

const TITLE = "Free Wedding Tools & Apps: calculators, checklist, planner, invites";
const DESCRIPTION = `${WEDDING_TOOLS.length} free wedding calculators (budget, cost splitter, shagun, catering, bar, savings and a checklist) and the apps to plan, invite and share photos with your whole family.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/wedding-tools" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/wedding-tools", images: [DEFAULT_SHARE_IMAGE] },
  twitter: { card: "summary_large_image" },
};

const FAQ_ITEMS = [
  {
    question: "Are the wedding calculators really free?",
    answer: "Yes. Every calculator on this page is free, with no sign-up and no limit. Use them as often as you like and share the results on WhatsApp.",
  },
  {
    question: "Do you keep what I type in?",
    answer: "No. The calculators work in your browser. The cost splitter and the checklist remember your list on your own device so it's there when you come back; nothing is sent to us.",
  },
  {
    question: "Which tool should we start with?",
    answer: "Start with the budget calculator to see what your wedding might cost, then the cost splitter to agree who pays for what. Once the date is fixed, the checklist tells you what to book each month.",
  },
  {
    question: "What's the difference between the free tools and the apps?",
    answer: "A free tool answers one question in a few seconds. The apps are where you do the work with your family: the planner keeps the guest list, budget, vendors and payments together, the invite maker sends invites and collects RSVPs, and the photo app gathers every picture in one link.",
  },
  {
    question: "Are these made for Indian weddings?",
    answer: "Yes. The prices are in rupees and based on typical Indian city prices, the checklist follows the Indian wedding season, and the tools know about haldi, mehendi, sangeet, baraat and shagun.",
  },
];

/** pandoratemplates.com/wedding-tools: every wedding app and free calculator in one place. */
export default async function Page() {
  const examples = toolExamples();
  const tools = WEDDING_TOOLS;
  const apps = WEDDING_APPS.filter((a) => a.key !== "shaadi-pack");
  const pack = WEDDING_APPS.find((a) => a.key === "shaadi-pack");
  const templates = (await getCatalogue().catch(() => [])).find((g) => g.category.key === "weddings")?.templates ?? [];
  const byKey = {
    tool: Object.fromEntries(WEDDING_TOOLS.map((t) => [t.key, { label: t.label, url: t.url, icon: t.icon }])),
    app: Object.fromEntries(WEDDING_APPS.map((a) => [a.key, { label: a.label, url: a.url, icon: a.icon }])),
  };
  const [first, ...rest] = tools;
  const budgetTool = tools.find((t) => t.key === "wedding-budget");

  return (
    <SiteShell cta={{ label: "Plan my wedding free", url: "/planner/signup?utm_source=wedding-tools&utm_content=header" }}>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: c.label, path: c.url },
          { name: "Wedding tools", path: "/wedding-tools" },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: TITLE,
          description: DESCRIPTION,
          url: `${siteUrl()}/wedding-tools`,
          mainEntity: {
            "@type": "ItemList",
            itemListElement: [...tools, ...WEDDING_APPS].map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.label, url: `${siteUrl()}${x.url}` })),
          },
        }}
      />

      {/* Hero */}
      <section className="relative overflow-hidden px-4 pb-12 pt-24 md:pb-24 md:pt-40" style={{ background: `linear-gradient(180deg, ${TINT} 0%, var(--cream) 85%)` }}>
        <Toran />
        <div className="relative mx-auto max-w-3xl text-center">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: ACCENT }}>
            The wedding toolkit
          </p>
          <h1 className="font-display text-[2.6rem] leading-[1.05] sm:text-5xl md:text-7xl">
            Everything for your wedding, <span style={{ color: ACCENT }}>in one place</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-charcoal/75 sm:mt-6 sm:text-lg md:text-xl">
            Free calculators for the questions every couple asks, and the apps to plan, invite and share photos with your whole family. Made for Indian weddings.
          </p>
          {/* Phones: one real answer from a calculator first, so the page shows what you get before any list. */}
          {examples["wedding-budget"] && budgetTool ? (
            <a href={budgetTool.url} className="card mx-auto mt-6 block max-w-sm rounded-3xl p-5 text-left md:hidden">
              <span className="flex items-center gap-2 text-sm font-semibold text-plum">
                <span className="grid size-8 place-items-center rounded-lg" style={{ background: TINT, color: ACCENT }}>
                  <FeatureIcon name={budgetTool.icon} className="size-4" />
                </span>
                {budgetTool.label}
              </span>
              <span className="mt-3 block text-sm text-charcoal/70">{examples["wedding-budget"].q}</span>
              <span className="mt-1 block font-display text-3xl" style={{ color: ACCENT }}>
                {examples["wedding-budget"].a}
              </span>
              <span className="mt-2 block text-sm font-semibold" style={{ color: ACCENT }}>
                Work out yours →
              </span>
            </a>
          ) : null}
          <p className="mt-4 text-xs font-medium text-plum/70 md:hidden">
            {tools.length} free calculators · No sign-up · {WEDDING_APPS.length} apps
          </p>
          <ul className="mt-8 hidden flex-wrap justify-center gap-2 text-sm md:flex">
            {[`${tools.length} free calculators`, "No sign-up for the tools", `${WEDDING_APPS.length} apps for the whole family`].map((x) => (
              <li key={x} className="rounded-full bg-paper/80 px-4 py-2 font-medium text-plum shadow-sm ring-1 ring-plum/5">
                {x}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap justify-center gap-3 md:mt-8">
            <a href="#free-tools" className="inline-flex items-center gap-2 rounded-full px-6 py-3.5 font-semibold text-paper shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lift" style={{ background: ACCENT }}>
              Try a free tool <span aria-hidden>↓</span>
            </a>
            <a href="#apps" className="inline-flex items-center gap-2 rounded-full bg-paper px-6 py-3.5 font-semibold text-plum shadow-soft ring-1 ring-plum/10 transition-all hover:-translate-y-0.5 hover:shadow-lift">
              See the apps
            </a>
          </div>
        </div>

        {/* A peek at real answers from the calculators */}
        <div className="relative mx-auto mt-14 hidden max-w-5xl grid-cols-3 gap-5 md:grid" aria-hidden>
          {(["wedding-budget", "shagun", "wedding-catering"] as const).map((k, i) => {
            const t = tools.find((x) => x.key === k);
            const e = examples[k];
            if (!t || !e) return null;
            return (
              <div key={k} className={`card rounded-3xl p-5 text-left ${i === 1 ? "md:-translate-y-4" : "md:rotate-[-1.2deg]"} ${i === 2 ? "md:rotate-[1.2deg]" : ""}`}>
                <div className="flex items-center gap-2 text-sm font-semibold text-plum">
                  <span className="grid size-8 place-items-center rounded-lg" style={{ background: TINT, color: ACCENT }}>
                    <FeatureIcon name={t.icon} className="size-4" />
                  </span>
                  {t.label}
                </div>
                <p className="mt-3 text-sm text-charcoal/70">{e.q}</p>
                <p className="mt-1 font-display text-3xl" style={{ color: ACCENT }}>
                  {e.a}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Jump links */}
      <nav aria-label="On this page" className="sticky top-16 z-20 border-y border-plum/8 bg-cream/90 px-4 backdrop-blur md:top-[4.25rem]">
        <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto py-2 text-sm font-semibold whitespace-nowrap text-plum">
          {[
            ["#free-tools", "Free calculators"],
            ["#apps", "Apps"],
            ["#step-by-step", "Step by step"],
            ...(templates.length ? [["#templates", "Sheets"]] : []),
            ["#faq", "Questions"],
          ].map(([href, label]) => (
            <li key={href}>
              <a href={href} className="block rounded-full px-4 py-2 transition-colors hover:bg-plum/5">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* Free calculators */}
      <section id="free-tools" className="scroll-mt-32 px-4 py-20 md:py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: ACCENT }}>
              Free · no sign-up
            </p>
            <h2 className="font-display text-4xl md:text-5xl">Free wedding calculators</h2>
            <p className="mt-4 text-lg text-charcoal/75">Put in your numbers, get the answer in seconds, share it with the family on WhatsApp.</p>
          </Reveal>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {first ? (
              <Reveal className="min-w-0 sm:col-span-2">
                <SmartLink
                  href={first.url}
                  className="group relative flex h-full flex-col justify-between gap-8 overflow-hidden rounded-3xl p-7 text-cream shadow-soft transition-shadow hover:shadow-lift md:flex-row md:items-end md:p-9"
                  style={{ background: "var(--plum)" }}
                >
                  <div className="max-w-md">
                    <span className="inline-flex items-center gap-2 rounded-full bg-marigold px-3 py-1 text-xs font-semibold text-plum">Start here</span>
                    <h3 className="mt-4 font-display text-3xl leading-tight text-cream md:text-4xl">{first.label}</h3>
                    <p className="mt-3 text-cream/80">{first.description}</p>
                    <span className="mt-6 inline-block font-semibold text-marigold transition-transform group-hover:translate-x-1">{first.cta} →</span>
                  </div>
                  {examples[first.key] ? (
                    <div className="shrink-0 rounded-2xl bg-cream/10 p-5 md:min-w-[15rem]">
                      <p className="text-sm text-cream/70">{examples[first.key]!.q}</p>
                      <p className="mt-1 font-display text-2xl text-marigold sm:text-3xl">{examples[first.key]!.a}</p>
                    </div>
                  ) : null}
                </SmartLink>
              </Reveal>
            ) : null}
            {rest.map((t, i) => {
              const e = examples[t.key];
              return (
                <Reveal key={t.key} delay={Math.min(i, 5) * 0.05} className="min-w-0">
                  <SmartLink href={t.url} className="card group flex h-full flex-col rounded-3xl p-6 transition-shadow hover:shadow-lift">
                    <div className="flex items-start justify-between gap-3">
                      <span className="grid size-12 place-items-center rounded-2xl" style={{ background: TINT, color: ACCENT }}>
                        <FeatureIcon name={t.icon} className="size-6" />
                      </span>
                      <span className="rounded-full bg-mint px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-wider text-teal">Free</span>
                    </div>
                    <h3 className="mt-4 font-display text-2xl leading-snug">{t.label}</h3>
                    <p className="mt-2 flex-1 text-charcoal/70">{t.description}</p>
                    {e ? (
                      <p className="mt-5 rounded-2xl bg-cream px-4 py-3 text-sm">
                        <span className="text-charcoal/70">{e.q}</span>
                        <span className="mx-1.5 text-charcoal/40" aria-hidden>
                          →
                        </span>
                        <strong className="font-semibold" style={{ color: ACCENT }}>
                          {e.a}
                        </strong>
                      </p>
                    ) : null}
                    <span className="mt-5 text-sm font-semibold transition-transform group-hover:translate-x-1" style={{ color: ACCENT }}>
                      {t.cta} →
                    </span>
                  </SmartLink>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Apps */}
      <section id="apps" className="scroll-mt-32 bg-sand px-4 py-20 md:py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: ACCENT }}>
              Apps for the whole family
            </p>
            <h2 className="font-display text-4xl md:text-5xl">When you&rsquo;re ready to plan it together</h2>
            <p className="mt-4 text-lg text-charcoal/75">Open them on any phone or laptop, invite the family, and everyone works from the same list.</p>
          </Reveal>
          <div className="grid gap-5 md:grid-cols-3">
            {apps.map((a, i) => (
              <Reveal key={a.key} delay={i * 0.06} className="min-w-0">
                <SmartLink href={a.url} className="card group flex h-full flex-col rounded-3xl p-7 transition-shadow hover:shadow-lift">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-14 place-items-center rounded-2xl" style={{ background: TINT, color: ACCENT }}>
                      <FeatureIcon name={a.icon} className="size-7" />
                    </span>
                    {APP_BADGES[a.key] ? <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-marigold-deep">{APP_BADGES[a.key]}</span> : null}
                  </div>
                  <h3 className="mt-5 font-display text-2xl leading-snug">{a.label}</h3>
                  <p className="mt-2 flex-1 text-charcoal/70">{a.description}</p>
                  <span className="mt-6 text-sm font-semibold transition-transform group-hover:translate-x-1" style={{ color: ACCENT }}>
                    {a.cta} →
                  </span>
                </SmartLink>
              </Reveal>
            ))}
          </div>
          {pack ? (
            <Reveal className="mt-5">
              <SmartLink
                href={pack.url}
                className="group relative flex flex-col gap-6 overflow-hidden rounded-3xl p-7 text-cream shadow-soft transition-shadow hover:shadow-lift md:flex-row md:items-center md:justify-between md:p-10"
                style={{ background: "linear-gradient(120deg, var(--plum) 0%, #5a2a55 100%)" }}
              >
                <div className="flex items-start gap-5">
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-marigold text-plum">
                    <FeatureIcon name={pack.icon} className="size-7" />
                  </span>
                  <div className="max-w-2xl">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-marigold">{APP_BADGES[pack.key] ?? "Save more"} · all three apps</p>
                    <h3 className="mt-2 font-display text-3xl leading-tight text-cream md:text-4xl">{pack.label}</h3>
                    <p className="mt-2 text-cream/80">{pack.description}</p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-marigold px-6 py-3 font-semibold text-plum transition-transform group-hover:-translate-y-0.5">
                  {pack.cta} →
                </span>
              </SmartLink>
            </Reveal>
          ) : null}
        </div>
      </section>

      {/* Step by step */}
      <section id="step-by-step" className="scroll-mt-32 px-4 py-20 md:py-28">
        <div className="mx-auto max-w-5xl">
          <Reveal className="mx-auto mb-14 max-w-2xl text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: ACCENT }}>
              Step by step
            </p>
            <h2 className="font-display text-4xl md:text-5xl">What you need, and when</h2>
            <p className="mt-4 text-lg text-charcoal/75">From the first budget talk to the last thank-you, here&rsquo;s which tool helps at each step.</p>
          </Reveal>
          <ol className="relative grid gap-10 before:absolute before:top-2 before:bottom-2 before:left-[1.375rem] before:w-px before:bg-plum/15 md:before:left-[1.625rem]">
            {STAGES.map((s, i) => (
              <li key={s.key} className="relative min-w-0">
                <Reveal delay={0.04} className="grid grid-cols-[2.75rem_1fr] gap-4 md:grid-cols-[3.25rem_1fr] md:gap-6">
                  <span className="relative z-10 grid size-11 place-items-center rounded-full font-display text-xl text-paper ring-8 ring-cream md:size-13 md:text-2xl" style={{ background: ACCENT }}>
                    {i + 1}
                  </span>
                  <div className="grid gap-4 md:grid-cols-[minmax(0,15rem)_1fr] md:gap-8">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-charcoal/60">{s.when}</p>
                      <h3 className="mt-1 font-display text-2xl md:text-3xl">{s.title}</h3>
                      <p className="mt-2 text-charcoal/70">{s.text}</p>
                    </div>
                    <ul className="grid content-start gap-2.5">
                      {s.items.map((item) => {
                        const x = byKey[item.kind][item.key];
                        if (!x) return null;
                        return (
                          <li key={item.kind + item.key}>
                            <SmartLink href={x.url} className="group flex items-center gap-4 rounded-2xl bg-paper p-4 shadow-soft ring-1 ring-plum/5 transition-shadow hover:shadow-lift">
                              <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: TINT, color: ACCENT }}>
                                <FeatureIcon name={x.icon} className="size-5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-x-2 font-semibold text-plum">
                                  {x.label}
                                  <span className={`rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider ${item.kind === "tool" ? "bg-mint text-teal" : "bg-sand text-marigold-deep"}`}>
                                    {item.kind === "tool" ? "Free tool" : "App"}
                                  </span>
                                </span>
                                <span className="mt-0.5 block text-sm text-charcoal/70">{item.why}</span>
                              </span>
                              <span className="text-charcoal/40 transition-transform group-hover:translate-x-1" aria-hidden>
                                →
                              </span>
                            </SmartLink>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <LinkCards
        id="templates"
        eyebrow="Prefer a spreadsheet?"
        heading="Ready-made wedding sheets"
        text="Buy once and keep it: Excel and Google Sheets files with the formulas already built in."
        cards={templates.map((t) => ({ title: t.title, text: t.text, url: t.url, cta: t.cta, icon: t.icon, image: t.image }))}
        tone="sand"
        accent={{ color: ACCENT, tint: TINT }}
      />

      <FAQ eyebrow="Questions" heading="Good to know" items={FAQ_ITEMS} />

      {/* Closing call to action */}
      <section className="px-4 pb-24">
        <Reveal className="mx-auto max-w-5xl overflow-hidden rounded-[2rem] px-6 py-14 text-center text-cream md:px-16 md:py-20" style={{ background: "var(--plum)" }}>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-marigold">Done with the numbers?</p>
          <h2 className="mx-auto mt-3 max-w-2xl font-display text-4xl leading-tight text-cream md:text-5xl">Plan the whole wedding with your family, in one app</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-cream/80">Guests and RSVPs, budget, vendors, payments, stay and shagun, shared with everyone who&rsquo;s helping.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <SmartLink href="/planner/signup?utm_source=wedding-tools" className="rounded-full bg-marigold px-7 py-3.5 font-semibold text-plum transition-transform hover:-translate-y-0.5">
              Start the planner free
            </SmartLink>
            <SmartLink href={c.url} className="rounded-full px-7 py-3.5 font-semibold ring-1 ring-cream/40 transition-colors hover:bg-cream/10">
              Everything in {c.label}
            </SmartLink>
          </div>
        </Reveal>
      </section>
    </SiteShell>
  );
}

/** A marigold toran (door garland) along the top of the hero. */
function Toran() {
  const flowers = Array.from({ length: 23 }, (_, i) => i);
  return (
    <svg className="pointer-events-none absolute inset-x-0 top-16 h-24 w-full md:top-20" viewBox="0 0 1200 96" preserveAspectRatio="xMidYMin slice" aria-hidden>
      <path d="M0 10 Q 300 46 600 10 Q 900 46 1200 10" fill="none" stroke="#A8651A" strokeOpacity=".35" strokeWidth="1.5" />
      {flowers.map((i) => {
        const x = (i + 0.5) * (1200 / flowers.length);
        const t = (x % 600) / 600;
        const y = 10 + 36 * 4 * t * (1 - t) * 0.5 + 2;
        const leaf = i % 3 === 1;
        return leaf ? (
          <path key={i} d={`M${x} ${y} q 7 14 0 30 q -7 -16 0 -30 z`} fill="#2A6E45" fillOpacity=".55" />
        ) : (
          <g key={i}>
            <circle cx={x} cy={y + 4} r={7.5} fill={i % 3 === 0 ? "#F2A93B" : "#E0675A"} fillOpacity=".85" />
            <circle cx={x} cy={y + 4} r={2.5} fill="#A8651A" fillOpacity=".6" />
          </g>
        );
      })}
    </svg>
  );
}

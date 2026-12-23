import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { JsonLd } from "@/components/JsonLd";
import { FAQ } from "@/components/sections/FAQ";
import { FeatureIcon } from "@/components/ui/FeatureIcon";
import { SmartLink } from "@/components/ui/SmartLink";
import { getPayloadClient } from "@/lib/cms/queries";
import { DEFAULT_SHARE_IMAGE } from "@/lib/cms/seo";
import { packInfo } from "@/lib/invitePlanner";
import { getPlanConfig } from "@/lib/invites";
import { getPhotoPlans, planOf } from "@/lib/photos/plans";
import { SAMPLE_PHOTOS } from "@/lib/photos/samples";
import { getPlans } from "@/lib/planner/server";
import { breadcrumbJsonLd, siteUrl } from "@/lib/structuredData";

export const revalidate = 300;

const TITLE = "Shaadi Pack: wedding planner, invite (website + PDF) and photo gallery in one";
const DESCRIPTION =
  "Plan the wedding with the family, send every family its own invite as a website or a PDF, then share every photo in one private link. Three apps, one payment.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/shaadi-pack" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/shaadi-pack", images: [DEFAULT_SHARE_IMAGE] },
  twitter: { card: "summary_large_image" },
};

const ACCENT = "#A23A2F";
const TINT = "#F8E1DD";
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const SIGNUP = "/planner/signup?pack=1&utm_source=shaadi-pack";

/** What each part looks like: the planner's real dashboard, the invite as a website (/shaadi) and a PDF (/pdf-invites), and real sample gallery photos. */
function PartVisual({ kind }: { kind: "planner" | "invite" | "photos" }) {
  if (kind === "planner")
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src="/planner/lp/dash.webp" alt="The planner's dashboard: 406 guests, 286 confirmed, budget and payments (demo wedding)" width={600} height={1298} loading="lazy" className="h-full w-full object-cover object-top" />
    );
  if (kind === "invite")
    return (
      <div className="grid h-full grid-cols-2">
        <div className="grid place-items-center bg-gradient-to-b from-[#7a1424] to-[#3d0a12] px-3 text-center text-[#fbf0dc]" role="img" aria-label="A sample wedding invite website">
          <div>
            <p className="text-[11px] tracking-[0.2em] text-[#e8b54a]">॥ श्री गणेशाय नमः ॥</p>
            <p className="mt-2 font-display text-2xl leading-tight">Aditi <span className="text-[#e8b54a]">&amp;</span> Kabir</p>
            <p className="mt-1 text-xs opacity-80">14 February 2027 · Jaipur</p>
            <div className="mx-auto mt-3 grid max-w-[200px] gap-1 text-left text-xs">
              {[["Haldi", "12 Feb"], ["Sangeet", "13 Feb"], ["Pheras", "14 Feb"]].map(([f, d]) => (
                <div key={f} className="flex justify-between border-b border-white/15 pb-1"><b className="font-semibold">{f}</b><span>{d}</span></div>
              ))}
            </div>
            <span className="mt-3 inline-block rounded-full bg-[#e8b54a] px-4 py-1.5 text-xs font-semibold text-[#3d0a12]">RSVP</span>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pdf-invites/lp/scene.webp" alt="A sample PDF wedding invite with buttons for directions, calendar and RSVP" width={743} height={990} loading="lazy" className="h-56 w-full object-cover" />
      </div>
    );
  const pics = ["bride-namaste", "bridal-bangles", "fairy-lights", "bridal-jewellery"];
  return (
    <div className="grid h-full grid-cols-2 gap-1 bg-white p-1">
      {pics.map((f) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={f} src={`/photos/samples/${f}-t.webp`} alt={SAMPLE_PHOTOS.find((p) => p.file === f)?.alt ?? ""} loading="lazy" className="h-full w-full rounded-lg object-cover" />
      ))}
    </div>
  );
}
const LOGIN = "/planner/login?pack=1&utm_source=shaadi-pack";
/** Sign up (or sign in), then the planner opens straight to the Shaadi pack payment. */
const BUY = "/planner/signup?pack=buy&utm_source=shaadi-pack";
const BUY_LOGIN = "/planner/login?pack=buy&utm_source=shaadi-pack";

/** Live prices from the admin: the pack, and what the three parts cost on their own. */
async function prices() {
  try {
    const payload = await getPayloadClient();
    const [pack, plans, invites, photos] = await Promise.all([packInfo(payload), getPlans(payload), getPlanConfig(payload), getPhotoPlans(payload)]);
    const family = plans.find((p) => p.planId === "family" && p.active);
    const invite = invites.plans.find((p) => p.id === "premium");
    const photo = planOf(photos, pack.photoPlan);
    return { pack, family, invite, photo };
  } catch (e) {
    console.error("[shaadi-pack] prices", e);
    return null;
  }
}

/** pandoratemplates.com/shaadi-pack: Planner + Invite + Photo gallery sold together; bought inside the planner. */
export default async function Page() {
  const p = await prices();
  const on = !!(p && p.pack.on && p.family);
  const parts = p && p.family && p.invite ? p.family.price + p.invite.price + p.photo.price : 0;
  const save = on && parts > p!.pack.price ? parts - p!.pack.price : 0;

  const products = [
    {
      icon: "CalendarHeart",
      kind: "planner" as const,
      name: "Online Wedding Planner",
      plan: p?.family ? `${p.family.name} plan` : "Family plan",
      price: p?.family?.price,
      links: [{ label: "See the online wedding planner", href: "/planner" }],
      points: [
        "Guests, RSVPs, rooms and cabs for every function",
        "Budget, vendors, advances and payment reminders",
        p?.family?.collaborators ? `You + ${p.family.collaborators} family members on the same planner` : "Your family on the same planner",
        "Shagun register and the day's run sheet",
      ],
    },
    {
      icon: "Mail",
      kind: "invite" as const,
      name: "Wedding Invite: Website + PDF",
      plan: p?.invite ? `${p.invite.name} plan` : "Premium plan",
      price: p?.invite?.price,
      links: [{ label: "See the invite website", href: "/shaadi" }, { label: "See the PDF invites", href: "/pdf-invites" }],
      points: [
        "Both included: send the website, the PDF or both",
        "Website with your names, functions, map and music",
        "PDF cards for your functions, with buttons for directions, calendar and RSVP",
        "A personal link and PDF for every family, showing only their functions",
        "RSVPs from either one fill in the planner's guest list",
      ],
    },
    {
      kind: "photos" as const,
      icon: "Image",
      name: "Wedding Photo Gallery",
      plan: p ? `${p.photo.name} plan` : "Premium plan",
      price: p?.photo.price,
      links: [{ label: "See the wedding photo gallery", href: "/photos" }],
      points: [
        p ? `Up to ${p.photo.maxPhotos.toLocaleString("en-IN")} photos in one private link` : "Every photo in one private link",
        "Albums for Haldi, Mehendi, Sangeet, Wedding…",
        "QR code card for the venue",
        p && p.photo.guestUploads ? "Guests add their own photos" + (p.photo.videoGb ? ` · ${p.photo.videoGb} GB of video` : "") : "Optional PIN for guests",
        ...(p?.photo.faces ? ["Sort photos by face; guests find theirs with a selfie"] : []),
      ],
    },
  ];

  return (
    <SiteShell cta={on ? { label: "Get the pack", url: BUY } : undefined}>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Weddings & Events", path: "/weddings" },
          { name: "Shaadi Pack", path: "/shaadi-pack" },
        ])}
      />
      {on ? (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Product",
            name: "Shaadi Pack",
            description: DESCRIPTION,
            url: `${siteUrl()}/shaadi-pack`,
            brand: { "@type": "Brand", name: "Pandora Templates" },
            offers: { "@type": "Offer", price: p!.pack.price, priceCurrency: "INR", availability: "https://schema.org/InStock", url: `${siteUrl()}/shaadi-pack` },
          }}
        />
      ) : null}

      <section className="px-4 pb-14 pt-32 md:pb-20 md:pt-40" style={{ background: `linear-gradient(180deg, ${TINT} 0%, var(--cream) 100%)` }}>
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: ACCENT }}>
            Shaadi Pack · three apps, one payment
          </p>
          <h1 className="font-display text-5xl leading-tight md:text-6xl">Plan it. Invite everyone. Keep every photo.</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-charcoal/75">
            The wedding planner your family shares, a wedding invite you can send as a website or a PDF, and a private photo gallery for after the wedding. All three are connected: your guest list fills the invite, and RSVPs come back by themselves.
          </p>
          {on ? (
            <div className="mx-auto mt-8 inline-block rounded-3xl bg-paper px-8 py-6 shadow-sm">
              <div className="font-display text-5xl text-plum">{inr(p!.pack.price)}</div>
              <div className="mt-1 text-charcoal/70">
                one-time{save ? (
                  <>
                    {" "}· worth <s>{inr(parts)}</s> · <b style={{ color: ACCENT }}>save {inr(save)}</b>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <SmartLink href={on ? BUY : SIGNUP} className="rounded-full bg-marigold px-7 py-3.5 text-lg font-semibold text-plum shadow-soft">
              {on ? "Get the Shaadi Pack" : "Start the planner free"}
            </SmartLink>
            <SmartLink href={on ? SIGNUP : LOGIN} className="rounded-full px-7 py-3.5 text-lg font-semibold text-plum ring-[1.5px] ring-plum/25">
              {on ? "Try free first" : "I already have a planner"}
            </SmartLink>
          </div>
          {on ? (
            <p className="mt-3 text-sm text-charcoal/70">
              Sign up with your email, then pay once by UPI or card. Or try the planner free for 31 days, no card, and buy the pack later.{" "}
              <SmartLink href={BUY_LOGIN} className="underline">Already have a planner? Sign in</SmartLink>
            </p>
          ) : (
            <p className="mt-3 text-sm text-charcoal/70">31-day free trial, no card.</p>
          )}
        </div>
      </section>

      <section className="px-4 py-16 md:py-20">
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
          {products.map((x) => (
            <div key={x.name} className="card flex flex-col overflow-hidden rounded-3xl" style={{ borderTop: `4px solid ${ACCENT}` }}>
              <div className="h-56 overflow-hidden" style={{ background: TINT }}><PartVisual kind={x.kind} /></div>
              <div className="flex flex-1 flex-col p-6 md:p-7">
              <span className="mb-4 grid size-12 place-items-center rounded-2xl" style={{ background: TINT, color: ACCENT }}>
                <FeatureIcon name={x.icon} className="size-6" />
              </span>
              <h2 className="font-display text-2xl">{x.name}</h2>
              <p className="mt-1 text-sm text-charcoal/65">
                {x.plan}
                {x.price ? <> · {inr(x.price)} on its own</> : null}
              </p>
              <ul className="mt-4 grid flex-1 content-start gap-2 text-[0.95rem]">
                {x.points.map((pt) => (
                  <li key={pt} className="flex gap-2">
                    <span style={{ color: ACCENT }}>✓</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                {x.links.map((l) => (
                  <SmartLink key={l.href} href={l.href} className="text-sm font-semibold hover:underline" style={{ color: ACCENT }}>
                    {l.label} →
                  </SmartLink>
                ))}
              </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-sand px-4 py-16 md:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center font-display text-4xl md:text-5xl">How it works</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              ["Sign up with your email", "Add your names, date, functions and guest list, now or later. Want to try first? The planner is free for 31 days, no card needed."],
              ["Choose the Shaadi Pack", "Tap Get the Shaadi Pack and the payment window opens right after sign-up. Trying it free first? Pick the pack from Plan & billing whenever you're ready. One payment by UPI or card."],
              ["Everything unlocks at once", "Your invite website and PDF invites go live on Premium with your planner's details filled in, and your photo gallery is upgraded (or made, if you hadn't started one). They all open on their own pages inside the planner, and the links come by email too."],
            ].map(([h, t], i) => (
              <li key={h} className="rounded-3xl bg-paper p-6">
                <span className="grid size-9 place-items-center rounded-full font-semibold text-cream" style={{ background: ACCENT }}>
                  {i + 1}
                </span>
                <h3 className="mt-4 font-display text-xl">{h}</h3>
                <p className="mt-2 text-charcoal/75">{t}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <FAQ
        eyebrow="Questions"
        heading="About the Shaadi Pack"
        items={[
          { question: "What is in the Shaadi Pack?", answer: `The Online Wedding Planner on the ${p?.family?.name ?? "Family"} plan, the wedding invite on ${p?.invite?.name ?? "Premium"} (invite website and PDF invites), and a wedding photo gallery on the ${p?.photo.name ?? "Premium"} plan, bought together in one payment.` },
          { question: "Do I get the invite website or the PDF invite?", answer: "Both. You make them from the same names, functions and guest list, and you can send the website, the PDF or both. RSVPs from either one come back to the same guest list." },
          { question: "How long does it last?", answer: `The planner plan is valid for ${p?.family ? Math.round(p.family.durationDays / 365) || 1 : 1} year, the invite stays live for its plan period, and the photo gallery stays online for ${p ? (p.photo.months >= 12 ? `${p.photo.months / 12} year${p.photo.months > 12 ? "s" : ""}` : `${p.photo.months} months`) : "its plan period"} after you buy, so the photos are there long after the wedding.` },
          { question: "I already made an invite or a photo gallery. Will I lose it?", answer: "No. Every planner already includes a free photo gallery, and the pack upgrades that same gallery with every photo in it. A gallery made earlier on /photos with the same email address is upgraded too, and so is an invite you connected to the planner." },
          { question: "Do I need to buy anything else?", answer: "No. One payment unlocks the planner plan, publishes the invite website and the PDF invites, and upgrades the photo gallery. Each one keeps its own validity, so the invite and the gallery keep working even after the planner plan ends." },
          { question: "Can I use a coupon code?", answer: "Yes. Enter it in the plan window before you pay. Codes made for the Shaadi Pack, or for everything, work on it." },
          { question: "Do my guests need to sign up?", answer: "No. Guests open the invite, its PDF and the photo gallery from a link on WhatsApp. Only you and the family members you add to the planner sign in." },
        ]}
      />

      <section className="px-4 pb-20 text-center" data-pt-final>
        <SmartLink href={on ? BUY : SIGNUP} className="inline-block rounded-full bg-marigold px-8 py-4 text-lg font-semibold text-plum shadow-soft">
          {on ? `Get the Shaadi Pack${p ? ` for ${inr(p.pack.price)}` : ""}` : "Start the planner free"}
        </SmartLink>
      </section>
    </SiteShell>
  );
}

import "server-only";
import { trackingScript } from "@/lib/tracking";
import { REVIEWS_CSS, reviewsHtml, type Review } from "@/lib/reviews";
import { appJsonLd, jsonLdScript, stickyCtaHtml } from "@/lib/appPage";
import { pickVariant } from "@/lib/adVariants";
import { whatsappHref, type SupportWhatsApp } from "@/lib/supportWhatsApp";
import { BRAND_HEAD } from "@/lib/brand";
import { DEFAULT_BOOK_PRICE } from "@/lib/photos/book";
import { planFeatures, renewalFor, type PhotoPlan } from "@/lib/photos/core";
import { esc, inr, jsonScript, page } from "@/lib/photos/pages/shared";
import { SAMPLE_ALBUMS, SAMPLE_PHOTOS, sampleFull, sampleThumb, type SamplePhoto } from "@/lib/photos/samples";

const photo = (f: string): SamplePhoto => SAMPLE_PHOTOS.find((p) => p.file === f)!;
const photos = (fs: string[]) => fs.map(photo);
/** The photos in the hero mock, in the order the three columns fill. */
const MOCK = photos(["mandap-garden", "mehendi-supari", "bride-namaste", "ring-exchange", "groom-sehra", "sangeet-dance", "bridal-bangles", "mangalsutra", "mandap-drapes"]);
/** "How it works" pictures, the face-sorting phone and the sign-up collage. */
const UPLOAD = photos(["haldi-marigold-hand", "rings-bangles", "sangeet-tree-lights"]);
const WA = photo("mandap-drapes");
const SELFIE = photos(["sangeet-dance", "mehendi-arms", "couple-walking", "gajra-hair", "ring-moment", "haldi-marigold-hand"]);
const START = photos(["mehendi-bride-bangles", "marigold-brass-bowl", "reception-stage"]);
/** The album tiles: the cover of each function in the sample gallery. */
const COVERS: Record<string, string> = { mehendi: "mehendi-hands", haldi: "marigold-brass-bowl", sangeet: "sangeet-dance", baraat: "groom-sehra", wedding: "ring-exchange", reception: "couple-throne", decor: "mandap-garden" };
const TILES = SAMPLE_ALBUMS.map((a) => ({ ...a, p: photo(COVERS[a.id] ?? SAMPLE_PHOTOS.find((p) => p.album === a.id)!.file), n: SAMPLE_PHOTOS.filter((p) => p.album === a.id).length }));
/** The People tab in the face-sorting picture: made-up names, photo counts and avatar colours. */
const PEOPLE: [string, number, string][] = [["Aditi", 412, "#c7672f"], ["Kabir", 398, "#3d6b8f"], ["Dadi ji", 214, "#7a1424"], ["Nani", 143, "#2f5d4a"], ["Bua", 96, "#9b4f7a"], ["Rohan", 88, "#6b4b8a"], ["Chintu", 57, "#a5781d"], ["Meera", 41, "#3e7c74"]];

const faq = (o: { freeDays: number; freeGrace: number; paidGrace: number }): [string, string][] => [
  ["When do the free days start?", `When you add your first photo, not when you sign up. Then the Free plan is online for ${o.freeDays} days, and you can upgrade any time; every photo you added stays.`],
  ["Do guests need an app?", "No. Guests open a link (or scan the QR code at the venue) and see every photo in their browser. No app, no sign-up."],
  ["Will my photos lose quality?", "Guests see sharp, fast-loading copies sized for phones and laptops. On the Royal plan, the full-size camera originals are kept for download too."],
  ["Can I keep it private?", "Yes. Add a PIN and only people who know it can open the gallery. Nobody can find your photos by searching."],
  ["Can guests add their own photos?", "On Premium and Royal, guests can send their photos to the gallery. They appear only after you approve them."],
  ["What happens when my plan ends?", `We email you two weeks before. You can renew or upgrade in one tap. If you don't, guests can't open the gallery any more, and we keep your photos for ${o.freeGrace} more days on the Free plan (${o.paidGrace} days on a paid plan), with a warning on your dashboard and by email, then delete them for good.`],
  ["How does face sorting work?", "On Premium and Royal, turn it on from your dashboard. Your phone or laptop finds the faces in each photo and groups them by person, so you can name people, arrange an album by person or download one person's photos. Guests can tap Find my photos and take a selfie to see the photos they are in; the selfie never leaves their phone. You can turn it off and delete all face data any time."],
  ["Can my photographer upload the photos?", "Yes. Share your private dashboard link with your photographer and they can upload straight into your albums."],
  ["I use the Pandora wedding planner. Do I need this separately?", "No. Every wedding planner (free trial or paid) includes this gallery on its Photo Gallery page, with the same features and plans, and you choose which family members can edit it. If you made a gallery here first with the same email, the planner connects it with all its photos."],
];

/** /photos: the landing page, with sign-up and sign-in. */
/** "6 months to 1 year": how long the paid plans stay online, for the line under "Pay once". Empty when unknown. */
/** "₹499 a year" plus any plan whose own renewal price differs, e.g. "₹499 a year (₹999 on Royal)". */
function renewalLine(plans: PhotoPlan[], general: number) {
  const own = plans.filter((p) => p.id !== "free" && renewalFor(plans, general, p.id) !== general);
  return `${inr(general)} a year${own.length ? ` (${own.map((p) => `${inr(renewalFor(plans, general, p.id))} on ${esc(p.name)}`).join(", ")})` : ""}`;
}

function onlineSpan(plans: PhotoPlan[]) {
  const m = plans.filter((p) => p.price > 0 && p.months > 0).map((p) => p.months);
  if (!m.length) return "";
  const say = (n: number) => (n % 12 === 0 ? `${n / 12} year${n === 12 ? "" : "s"}` : `${n} month${n === 1 ? "" : "s"}`);
  const lo = Math.min(...m), hi = Math.max(...m);
  return lo === hi ? say(lo) : `${say(lo)} to ${say(hi)}`;
}

export function landingHtml(o: { plans: PhotoPlan[]; banner: string; renewalPrice: number; bookPrice?: number; site: string; source: string; reviews?: Review[]; v?: string | null; freeGraceDays?: number; paidGraceDays?: number; pack?: { on: boolean; price: number; photoPlan?: string } | null; whatsapp?: SupportWhatsApp | null }) {
  const hero = pickVariant("photos", o.v).headline;
  // The shortest real review (ticked in the admin) becomes a proof line under the hero buttons.
  const proof = (o.reviews ?? []).filter((r) => r.quote.length <= 140).sort((a, b) => a.quote.length - b.quote.length)[0];
  const paid = o.plans.filter((p) => p.id !== "free");
  const free = o.plans.find((p) => p.id === "free")!;
  const host = o.site.replace(/^https?:\/\//, "");
  const bookPlans = o.plans.filter((p) => p.book && p.id !== "free").map((p) => p.name).join(" and ");
  const FAQ = faq({ freeDays: free.freeDays, freeGrace: o.freeGraceDays ?? 14, paidGrace: o.paidGraceDays ?? 31 });
  const cards = o.plans
    .map(
      (p) => `<section class="plan${p.badge ? " pick" : ""}">
  <h3>${esc(p.name)}</h3>${p.badge ? `<p class="badge">${esc(p.badge)}</p>` : ""}
  <p class="price">${p.id === "free" ? inr(0) : inr(p.price)}<small>${p.id === "free" ? `for ${p.freeDays} days, from your first photo` : "one time"}</small></p>
  <p class="tag">${esc(p.tagline)}</p>
  <ul>${planFeatures(p).map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
</section>`,
    )
    .join("");
  const title = "Wedding Photo Sharing: every photo in one link | Pandora Templates";
  const description = `Share all your wedding photos and videos in one link: albums for every function, a QR code for the venue and guest uploads. Start free, plans from ${inr(Math.min(...paid.map((p) => p.price)))}.`;
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };

  const body = `
${o.banner ? `<div class="banner">${esc(o.banner)}</div>` : ""}
<header class="w top"><a class="logo" href="/"><img src="/icon.svg" alt="" width="30" height="30">Pandora Templates</a>
<nav><a href="#how" class="hide-s">How it works</a><a href="#plans" class="hide-s">Plans</a><button class="btn btn-g btn-s" id="signinBtn" type="button">Sign in</button></nav></header>
<main>
<section class="w hero">
 <div>
  <p class="kicker">Wedding photo sharing</p>
  <h1>${esc(hero.h)}</h1>
  <p class="lead">${esc(hero.p)}</p>
  <div class="ctas"><a class="btn btn-p" href="#start">Create my gallery, free</a><a class="btn btn-g" href="/photos/demo" data-demo="hero-button">See a sample gallery</a></div>
  <p class="small">Free for ${free.freeDays} days from your first photo, with up to ${free.maxPhotos} photos. No card needed. Included free in the <a href="/planner">Pandora wedding planner</a>.</p>
  ${proof ? `<p class="proof">“${esc(proof.quote)}” <b>${esc(proof.name)}</b>${proof.detail ? ` · ${esc(proof.detail)}` : ""}</p>` : ""}
 </div>
 <a class="mock" href="/photos/demo" data-demo="hero-mock" aria-label="Open a sample wedding gallery">
  <div class="mock-top"><b>Aditi & Kabir</b><span>12 Feb 2027</span></div>
  <div class="mock-tabs" aria-hidden="true"><span class="on">All</span>${SAMPLE_ALBUMS.map((a) => `<span>${esc(a.name)}</span>`).join("")}</div>
  <div class="mock-grid">${MOCK.map((p, i) => `<img src="${sampleThumb(p)}" alt="${esc(p.alt)}" width="${p.w}" height="${p.h}" ${i < 3 ? 'fetchpriority="high"' : i < 6 ? "" : 'loading="lazy"'} decoding="async">`).join("")}</div>
  <span class="mock-cta">Open the sample gallery →</span>
 </a>
</section>

<section id="how" class="how"><div class="w">
 <h2>Three steps from your camera roll to every phone</h2>
 <div class="how-x" data-photos-explainer data-cta-href="#start" data-cta-text="Create my gallery, free"></div>
 <ol class="how-steps">
  <li><span class="how-n" aria-hidden="true">1</span><h3>Create your gallery</h3><p>Type your names. Your link is ready in seconds.</p>
   <div class="how-v" aria-hidden="true"><span class="mk-in">Aditi &amp; Kabir</span><span class="mk-link">${esc(host)}/p/aditi-kabir</span></div></li>
  <li><span class="how-n" aria-hidden="true">2</span><h3>Add photos and videos</h3><p>Drag in hundreds at once from your phone or laptop, or hand the upload link to your photographer.</p>
   <div class="how-v" aria-hidden="true"><div class="up-th">${UPLOAD.map((p) => `<img src="${sampleThumb(p)}" alt="" width="${p.w}" height="${p.h}" loading="lazy" decoding="async">`).join("")}</div><div class="up-bar"><i></i></div><small>Uploading 248 of 312</small></div></li>
  <li><span class="how-n" aria-hidden="true">3</span><h3>Share one link</h3><p>Send it to the family group on WhatsApp, or print the QR code for the reception tables.</p>
   <div class="how-v wa" aria-hidden="true"><div class="wa-b"><div class="wa-card"><img src="${sampleThumb(WA)}" alt="" width="${WA.w}" height="${WA.h}" loading="lazy" decoding="async"><b>Aditi &amp; Kabir's wedding photos</b><small>${esc(host)}</small></div><p>Every photo from haldi to vidaai is here 🙏</p><span class="wa-t">9:41 <i>✓✓</i></span></div></div></li>
 </ol>
</div></section>

<section class="alb"><div class="w">
 <div class="alb-head"><h2>Every function gets its own album</h2><p>Guests tap Sangeet and see the sangeet. Our sample gallery has ${SAMPLE_PHOTOS.length} photos across ${SAMPLE_ALBUMS.length} functions, so you can try it the way your family will.</p></div>
 <div class="alb-grid">${TILES.map((t) => `<a class="tile t-${t.id}" href="/photos/demo" data-demo="albums" aria-label="${esc(t.name)}: ${t.n} photos in the sample gallery"><img src="${t.id === "wedding" ? sampleFull(t.p) : sampleThumb(t.p)}" alt="${esc(t.p.alt)}" width="${t.p.w}" height="${t.p.h}" loading="lazy" decoding="async"><span><b>${esc(t.name)}</b><small>${t.n} photos</small></span></a>`).join("")}</div>
 <p class="alb-more"><a class="btn btn-g" href="/photos/demo" data-demo="albums-button">Open the sample gallery</a><span>Name your own albums too: Roka, Cocktail, Vidaai, anything.</span></p>
</div></section>

<section class="fx" id="faces"><div class="w fx-in">
 <div class="fx-copy">
  <h2>Find anyone in your photos</h2>
  <p class="fx-lead">Pandora groups your wedding photos by the faces in them. Tap Dadi ji and see every photo she is in. Guests take a selfie and get just their own photos, ready to download.</p>
  <dl class="fx-ways">
   <div><dt>Sort by person</dt><dd>Scan from your dashboard. Name people, merge duplicates, then arrange an album by person or download one person's photos.</dd></div>
   <div><dt>Find my photos</dt><dd>Guests take a selfie on the gallery page and see only the photos they are in. The selfie stays on their phone.</dd></div>
   <div><dt>Sorted as they arrive</dt><dd>New photos from you, your photographer and your guests are sorted as they upload.</dd></div>
  </dl>
  <p class="fx-note">On Premium and Royal. Face sorting stays off until you turn it on, and you can delete all face data from your dashboard at any time.</p>
 </div>
 <div class="fx-vis" aria-hidden="true">
  <div class="ppl-card">
   <div class="ppl-top"><b>People</b><span>18 found in 1,240 photos</span></div>
   <ul class="ppl">${PEOPLE.map(([n, c, col], i) => `<li style="--i:${i};--c:${col}"${n === "Dadi ji" ? ' class="on"' : ""}><span class="av">${esc(n[0])}</span><b>${esc(n)}</b><small>${c}</small></li>`).join("")}</ul>
   <div class="ppl-act"><span>Dadi ji, 214 photos</span><span class="chip">Arrange by person</span><span class="chip">Download all 214</span></div>
  </div>
  <div class="selfie">
   <div class="selfie-top">Find my photos</div>
   <div class="selfie-face"><svg viewBox="0 0 64 64"><circle cx="32" cy="25" r="12"/><path d="M10 60c2-13 11-20 22-20s20 7 22 20"/></svg><i class="scan"></i></div>
   <p class="selfie-res">You are in 24 photos</p>
   <div class="selfie-grid">${SELFIE.map((p) => `<img src="${sampleThumb(p)}" alt="${esc(p.alt)}" width="${p.w}" height="${p.h}" loading="lazy" decoding="async">`).join("")}</div>
   <span class="selfie-dl">Download my photos</span>
  </div>
 </div>
</div></section>

<section class="bk"><div class="w bk-in">
 <img src="/photos/book-spread.webp" alt="Two facing pages of a photo book: the Sangeet chapter and two photos from the night" width="1400" height="700" loading="lazy" decoding="async">
 <div><h2>Then print it as a book</h2>
  <p>Choose a size and length, and your gallery becomes an album with a chapter for every function. Swap photos, change the layout, write a line under the ones that need it.</p>
  <p>You get one print-ready PDF for any print shop or album lab. Arranging it is free; the PDF ${bookPlans ? `comes with ${esc(bookPlans)}, or costs` : "costs"} ${inr(o.bookPrice ?? DEFAULT_BOOK_PRICE)} once${bookPlans ? " on any other plan" : ""}.</p></div>
</div></section>

<section class="gv"><div class="w">
 <h2>Easy for Nani. Private for you.</h2>
 <div class="gv-x" data-guest-upload data-cta-href="#start" data-cta-text="Create my gallery, free"></div>
 <div class="gv-cols">
  <div><h3>What guests get</h3><ul>
   <li><b>No app, no sign-up.</b> The link opens in any phone's browser.</li>
   <li><b>Fast at the venue.</b> Photos are resized to load quickly, even on a weak network.</li>
   <li><b>Their favourites, saved.</b> One tap downloads a photo or a whole album.</li>
   <li><b>A place for their shots.</b> On Premium and Royal, guests upload the candid photos from their phones.</li>
   <li><b>The wedding film.</b> Highlight video and full film play right in the gallery on Premium and Royal.</li>
  </ul></div>
  <div><h3>What you control</h3><ul>
   <li><b>A PIN if you want one.</b> Only people with the link and PIN can open it, and nobody finds it by searching.</li>
   <li><b>Approval first.</b> Guest photos appear only after you approve them.</li>
   <li><b>Your photographer uploads.</b> Share your dashboard link and they add straight into your albums.</li>
   <li><b>A QR card for the tables.</b> Print it so guests find the gallery during the reception.</li>
   <li><b>Full-size originals.</b> Royal keeps every camera original for download.</li>
  </ul></div>
 </div>
</div></section>

<section id="plans" class="pl"><div class="w">
 <div class="pl-head"><h2>Pay once. No monthly fees.</h2><p>Start free for ${free.freeDays} days from your first photo. ${onlineSpan(o.plans) ? `Paid plans stay online for ${onlineSpan(o.plans)}; after that, ${renewalLine(o.plans, o.renewalPrice)} keeps your gallery online.` : `Keep any plan online longer for ${renewalLine(o.plans, o.renewalPrice)}.`}</p></div>
 <div class="plans">${cards}</div>
 ${o.pack?.on ? `<a class="packcta" href="/shaadi-pack"><b>Planning the whole wedding?</b> The Shaadi Pack gives you the online planner, a wedding invite (website and PDF) and a ${esc(o.plans.find((p) => p.id === (o.pack?.photoPlan ?? "premium"))?.name ?? "Premium")} photo gallery for ${inr(o.pack.price)}, in one payment. <span>See the Shaadi Pack</span></a>` : ""}
</div></section>

<section id="start" class="st" data-pt-final><div class="w st-in">
 <div class="st-copy">
  <h2>Make your gallery now</h2>
  <p>Your link is ready in under a minute. Add photos whenever you like: the free days start with your first photo.</p>
  <ul class="ticks"><li>No card needed</li><li>Up to ${free.maxPhotos.toLocaleString("en-IN")} photos free</li><li>Upgrade any time from your dashboard</li></ul>
  <div class="st-pics" aria-hidden="true">${START.map((p) => `<img src="${sampleThumb(p)}" alt="" width="${p.w}" height="${p.h}" loading="lazy" decoding="async">`).join("")}</div>
 </div>
 <div class="card start-card">
  <h3>Create your gallery</h3>
  <form id="createForm" novalidate>
   <div class="field"><label for="cNames">Your names</label><input id="cNames" autocomplete="off" placeholder="Aditi & Kabir" maxlength="80" required></div>
   <div class="field"><label for="cEmail">Email</label><input id="cEmail" type="email" autocomplete="email" placeholder="you@example.com" required><p class="hint">We send your private dashboard link here.</p></div>
   <div class="row"><div class="field sp"><label for="cDate">Wedding date (optional)</label><input id="cDate" type="date"></div><div class="field sp"><label for="cPhone">Phone (optional)</label><input id="cPhone" type="tel" autocomplete="tel" placeholder="98765 43210"></div></div>
   <p class="err" id="cErr"></p>
   <button class="btn btn-p" id="cGo" type="submit">Create my gallery</button>
  </form>
 </div>
</div></section>

${reviewsHtml(o.reviews ?? [], "Couples sharing their photos")}
<section class="qa"><div class="w qa-in">
 <div class="qa-side"><h2>Questions couples ask</h2><p>Still deciding? <a href="/photos/demo" data-demo="faq">Open the sample gallery</a> and look around the way a guest would.</p></div>
 <div class="qa-list">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
</div></section>
</main>
${stickyCtaHtml("Create my gallery, free", "#start", { bg: "#7a1424", fg: "#fff" })}
<footer class="ft"><div class="w ft-in">
 <a class="logo" href="/"><img src="/icon.svg" alt="" width="26" height="26">Pandora Templates</a>
 <nav aria-label="More from Pandora Templates"><a href="/photos/demo" data-demo="footer">Sample gallery</a><a href="/shaadi">Wedding invite maker</a><a href="/planner">Online wedding planner</a><a href="/shaadi-pack">Shaadi Pack</a>${o.whatsapp ? `<a href="${esc(whatsappHref(o.whatsapp))}" target="_blank" rel="noopener">WhatsApp us</a>` : ""}</nav>
</div></footer>

<dialog id="signin"><div class="dlg">
 <h3>Open your gallery</h3>
 <div id="s1"><p class="hint">Type the email you used. We'll send you a 6-digit code.</p>
  <div class="field"><input id="sEmail" type="email" autocomplete="email" placeholder="you@example.com"></div>
  <p class="err" id="sErr"></p><div class="row"><button class="btn btn-p" id="sSend" type="button">Send code</button><button class="btn btn-x" type="button" data-close>Cancel</button></div></div>
 <div id="s2" hidden><p class="hint">Check your email for the code.</p>
  <div class="field"><input id="sCode" inputmode="numeric" maxlength="6" placeholder="123456" autocomplete="one-time-code"></div>
  <p class="err" id="sErr2"></p><div class="row"><button class="btn btn-p" id="sVerify" type="button">Open</button><button class="btn btn-x" type="button" data-close>Cancel</button></div></div>
 <div id="s3" hidden><p class="hint">Your galleries:</p><div id="sList"></div></div>
</div></dialog>`;

  // The shared landing look (public/brand/pandora.css); the gallery and dashboard keep their own.
  const css = `
:root{--paper:var(--pt-cream);--card:var(--pt-paper);--ink:var(--pt-charcoal);--mut:var(--pt-muted);--line:var(--pt-line);--plum:var(--pt-plum);--marigold:var(--pt-marigold);--pt-accent:var(--sindoor)}
body{font:16px/1.65 var(--pt-sans)}
h1,h2,h3{font-family:var(--pt-serif);font-weight:400;color:var(--plum)}
.btn{font-family:var(--pt-sans);white-space:nowrap}.btn-s{min-height:44px}
.banner{background:var(--marigold);text-align:center;padding:8px 16px;font-weight:500}
.top{display:flex;align-items:center;justify-content:space-between;padding:18px 20px}
.logo{display:flex;align-items:center;gap:10px;color:var(--plum);text-decoration:none;font:400 21px var(--pt-serif);white-space:nowrap}
@media (max-width:420px){.logo{font-size:18px}}
.top nav{display:flex;gap:20px;align-items:center}.top nav a{color:var(--ink);text-decoration:none;font-weight:500}
@media (max-width:720px){.hide-s{display:none}}
.hero{display:grid;grid-template-columns:1.05fr .95fr;gap:44px;align-items:center;padding-top:28px;padding-bottom:70px}
.kicker{color:var(--sindoor);font-weight:600;letter-spacing:.08em;text-transform:uppercase;font-size:14px}
.hero h1{font-size:clamp(42px,5.8vw,72px)}
.lead{font-size:19px;color:var(--mut);margin:20px 0 28px;max-width:32em}
.ctas{display:flex;gap:12px;flex-wrap:wrap}.small{font-size:15px;color:var(--mut);margin-top:14px}
.hero>*{min-width:0}@media (max-width:900px){.hero{grid-template-columns:1fr}}
/* phones: smaller type so the buttons and the top of the sample gallery both fit on the first screen */
@media (max-width:600px){.hero{gap:18px;padding-top:6px}.hero h1{font-size:36px}.lead{font-size:16px;margin:12px 0 20px}.small{font-size:13.5px;margin-top:10px}.kicker{font-size:12px}}
.proof{font-size:14px;color:var(--ink);margin-top:14px;max-width:34em}.proof b{color:var(--plum)}
.mock{display:block;position:relative;color:inherit;text-decoration:none;background:#fff;border:1px solid var(--line);border-radius:28px;padding:18px;box-shadow:0 30px 60px -30px #7a142455;transform:rotate(1.5deg);transition:transform .3s,box-shadow .3s}
.mock:hover{transform:rotate(0) translateY(-4px);box-shadow:0 36px 70px -30px #7a142477}
.mock-top{display:flex;justify-content:space-between;align-items:baseline;font-family:var(--pt-serif);font-size:24px;color:var(--plum);padding:4px 6px 10px}.mock-top span{font:14px var(--pt-sans);color:var(--mut)}
.mock-tabs{display:flex;gap:8px;margin-bottom:12px;overflow:hidden}.mock-tabs span{padding:4px 12px;border-radius:999px;background:var(--paper);font-size:14px;white-space:nowrap}.mock-tabs .on{background:var(--sindoor);color:#fff}
.mock-grid{columns:3;column-gap:8px;max-height:400px;overflow:hidden;-webkit-mask-image:linear-gradient(#000 70%,#0000);mask-image:linear-gradient(#000 70%,#0000)}
.mock-grid img{display:block;width:100%;height:auto;border-radius:10px;margin-bottom:8px;break-inside:avoid;background:linear-gradient(135deg,#f3d9c9,#e7b7a3 55%,#d98f7a)}
.mock-cta{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);background:var(--ink);color:#fff;border-radius:999px;padding:8px 18px;font-weight:600;font-size:15px;white-space:nowrap;box-shadow:0 8px 20px #0003}
@media (max-width:520px){.mock-grid{max-height:320px}.mock{transform:none}}
h2{font-size:clamp(32px,4.4vw,52px);line-height:1.08;margin:0 0 14px;letter-spacing:-.01em;text-wrap:balance}
main h3{font-size:24px;line-height:1.2;margin:0}
:focus-visible{outline:3px solid var(--marigold);outline-offset:3px}
/* How it works: three real steps, each with its own small picture of what happens */
.how{background:var(--card);border-top:1px solid var(--line);padding:84px 0 88px}
.how h2{max-width:15em}
/* the animated explainer (public/photos-explainer/) above the three steps */
.how-x{margin:36px 0 12px}
.how-steps{list-style:none;margin:44px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:34px;position:relative}
.how-steps::before{content:"";position:absolute;left:22px;right:22px;top:22px;border-top:2px dashed #e7c79a}
.how-steps li{position:relative;display:flex;flex-direction:column;min-width:0}
.how-n{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:var(--plum);color:#fff;font:400 22px var(--pt-serif);box-shadow:0 0 0 8px var(--card);margin-bottom:18px}
.how-steps p{color:var(--mut);margin:6px 0 18px;max-width:22em}
.how-v{margin-top:auto;background:var(--paper);border:1px solid var(--line);border-radius:18px;padding:16px;min-height:150px;display:flex;flex-direction:column;justify-content:center;gap:10px}
.mk-in{background:#fff;border:1.5px solid var(--sindoor);border-radius:12px;padding:10px 14px;font-weight:500;color:var(--ink)}
.mk-link{align-self:flex-start;background:var(--plum);color:#fff;border-radius:999px;padding:5px 14px;font-size:13.5px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.up-th{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.up-th img{width:100%;height:56px;object-fit:cover;border-radius:8px;display:block}
.up-bar{height:6px;border-radius:9px;background:var(--line);overflow:hidden}.up-bar i{display:block;height:100%;width:79%;background:var(--sindoor);border-radius:9px}
.how-v small{font-size:13.5px;color:var(--mut)}
.wa{background:#efe7dc;padding:14px}
.wa-b{align-self:flex-end;max-width:92%;background:#d9fdd3;border-radius:12px 4px 12px 12px;padding:5px 5px 6px;box-shadow:0 1px 1px #0001;font-size:14px;line-height:1.4}
.wa-card{display:grid;grid-template-columns:52px minmax(0,1fr);column-gap:10px;background:#cfeec8;border-radius:8px;padding:6px;align-items:center}
.wa-card img{grid-row:span 2;width:52px;height:52px;object-fit:cover;border-radius:6px}.wa-card b{font-size:13.5px;line-height:1.3;color:#111}.wa-card small{font-size:12px;color:#55705a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wa-b p{margin:6px 6px 0;color:#111}.wa-t{display:block;text-align:right;font-size:11.5px;color:#667;margin:0 6px}.wa-t i{font-style:normal;color:#34b7f1}
@media (max-width:860px){.how{padding:60px 0}.how-steps{grid-template-columns:1fr;gap:30px;margin-top:30px}.how-steps::before{left:22px;right:auto;top:22px;bottom:22px;border-top:0;border-left:2px dashed #e7c79a}.how-steps li{padding-left:66px}.how-n{position:absolute;left:0;top:0;margin:0}.how-v{max-width:420px}}
/* Albums: one tile per function, linking into the sample gallery */
.alb{padding:88px 0}
.alb-head{display:grid;grid-template-columns:1fr 1fr;gap:20px 48px;align-items:end;margin-bottom:30px}.alb-head h2{margin:0}.alb-head p{color:var(--mut);margin:0;max-width:30em}
.alb-grid{display:grid;grid-template-columns:repeat(5,1fr);grid-template-rows:230px 230px;gap:12px;grid-template-areas:"meh hal wed wed san" "bar rec wed wed dec"}
.t-mehendi{grid-area:meh}.t-haldi{grid-area:hal}.t-wedding{grid-area:wed}.t-sangeet{grid-area:san}.t-baraat{grid-area:bar}.t-reception{grid-area:rec}.t-decor{grid-area:dec}
.tile{position:relative;display:block;overflow:hidden;border-radius:18px;background:#e9dcd6;color:#fff;text-decoration:none;isolation:isolate}
.tile img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .5s}
.tile::after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 45%,#1d0d1fcc);z-index:0}
.tile span{position:absolute;left:16px;right:16px;bottom:14px;z-index:1}.tile b{display:block;font:400 26px/1.1 var(--pt-serif)}.tile small{font-size:13.5px;opacity:.9}
.t-wedding b{font-size:clamp(34px,4vw,52px)}.t-wedding span{left:24px;bottom:22px}
.tile:hover img{transform:scale(1.04)}
.alb-more{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:26px 0 0;color:var(--mut)}
@media (max-width:860px){.alb{padding:60px 0}.alb-head{grid-template-columns:1fr}
 .alb-grid{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:10px;margin:0 -20px;padding:0 20px 6px;scrollbar-width:none}.alb-grid::-webkit-scrollbar{display:none}
 .tile{flex:0 0 62%;height:300px;scroll-snap-align:start;scroll-margin-left:20px}.t-wedding b{font-size:30px}.t-wedding span{left:16px;bottom:14px}}
/* Face sorting: the one dark band on the page */
.fx{background:#26122f;color:#efe4ef;padding:96px 0;overflow:hidden}
.fx-in{display:grid;grid-template-columns:1fr 1.05fr;gap:56px;align-items:center}
.fx h2{color:#fff}.fx-lead{font-size:18px;color:#dccbe0;max-width:30em;margin:0 0 30px}
.fx-ways{margin:0;display:grid;gap:20px}.fx-ways div{border-left:3px solid var(--marigold);padding-left:16px}
.fx-ways dt{font:400 22px var(--pt-serif);color:#fff}.fx-ways dd{margin:4px 0 0;color:#cbb8cf;font-size:15.5px}
.fx-copy{max-width:640px}.fx-note{margin:28px 0 0;font-size:14px;color:#b9a3be;max-width:34em}
.fx-vis{position:relative;padding:0 0 70px}
.ppl-card{background:#fffdf8;color:var(--ink);border-radius:24px;padding:20px 18px 18px;margin-right:185px;box-shadow:0 30px 60px -20px #0008}
.ppl-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:14px}.ppl-top b{font:400 24px var(--pt-serif);color:var(--plum)}.ppl-top span{font-size:13px;color:var(--mut)}
.ppl{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:14px 8px;text-align:center}
.ppl li{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 2px;border-radius:14px}
.ppl .av{display:grid;place-items:center;width:50px;height:50px;border-radius:50%;background:var(--c);color:#fff;font:400 26px var(--pt-serif);margin-bottom:4px}
.ppl b{font-size:14px;font-weight:600}.ppl small{font-size:12.5px;color:var(--mut)}
.ppl li.on{background:#fbeede;box-shadow:inset 0 0 0 2px var(--marigold)}
.ppl-act{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border-top:1px solid var(--line);margin-top:14px;padding-top:14px;font-size:13.5px}.ppl-act>span:first-child{font-weight:600;color:var(--plum);margin-right:auto}
.chip{border:1.5px solid var(--sindoor);color:var(--sindoor);border-radius:999px;padding:4px 12px;font-weight:600;font-size:13px}
.selfie{position:absolute;right:0;bottom:0;width:200px;background:#fff;color:var(--ink);border-radius:30px;border:7px solid #120816;padding:14px 12px 16px;box-shadow:0 30px 60px -16px #000a;text-align:center}
.selfie-top{font:400 19px var(--pt-serif);color:var(--plum);margin-bottom:10px}
.selfie-face{position:relative;width:84px;height:84px;margin:0 auto;border-radius:50%;background:#f3e6da;overflow:hidden;box-shadow:0 0 0 3px var(--marigold)}
.selfie-face svg{width:100%;height:100%;fill:#c9a98f}
.scan{position:absolute;left:0;right:0;top:50%;height:2px;background:var(--marigold);box-shadow:0 0 10px var(--marigold)}
.selfie-res{font-weight:600;font-size:14px;margin:10px 0 8px}
.selfie-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.selfie-grid img{width:100%;height:auto;aspect-ratio:1;object-fit:cover;border-radius:6px;display:block}
.selfie-dl{display:block;margin-top:10px;background:var(--sindoor);color:#fff;border-radius:999px;padding:7px;font-weight:600;font-size:13px}
/* one moment: the people settle in when the band scrolls into view (not with reduced motion) */
.fxjs .fx .ppl li{opacity:0;transform:translateY(8px)}
.fxjs .fx.go .ppl li{opacity:1;transform:none;transition:opacity .45s,transform .45s;transition-delay:calc(var(--i) * 70ms)}
.fx.go .scan{animation:scan 1.6s ease-in-out .5s 2 both}
@keyframes scan{0%{top:8%}50%{top:88%}100%{top:50%}}
@media (prefers-reduced-motion:reduce){.fxjs .fx .ppl li{opacity:1;transform:none;transition:none}.fx.go .scan{animation:none}.tile img{transition:none}}
@media (max-width:960px){.fx{padding:64px 0}.fx-in{grid-template-columns:1fr;gap:40px}.fx-vis{max-width:560px}}
@media (max-width:560px){.ppl-card{margin-right:0;padding:16px}.ppl{grid-template-columns:repeat(4,1fr);gap:10px 4px}.ppl .av{width:46px;height:46px;font-size:21px}.ppl b{font-size:12.5px}
 .ppl-act>span:first-child{width:100%}.fx-vis{padding-bottom:0}.selfie{position:relative;margin:-14px 8px 0 auto;width:200px}.ppl-act{padding-bottom:22px}}
/* Guests and couple */
.bk{padding:88px 0}.bk-in{display:grid;grid-template-columns:1.35fr 1fr;gap:52px;align-items:center}.bk img{width:100%;height:auto;border-radius:4px;box-shadow:0 24px 50px -18px #2b1a1c66}.bk p{color:var(--mut);max-width:34em}
@media (max-width:900px){.bk{padding:60px 0}.bk-in{grid-template-columns:1fr;gap:28px}}
.gv{background:var(--card);border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:84px 0}
/* the guest-upload story (public/photos-explainer/guest-upload.*): QR at the venue to approved photos */
.gv-x{margin:30px 0 8px}
.gv-cols{display:grid;grid-template-columns:1fr 1fr;gap:56px;margin-top:30px}
.gv-cols h3{font-size:26px;padding-bottom:12px;border-bottom:2px solid var(--plum)}
.gv-cols ul{list-style:none;margin:0;padding:0}.gv-cols li{padding:14px 0;border-bottom:1px solid var(--line);color:var(--mut)}.gv-cols li b{color:var(--ink);font-weight:600}
@media (max-width:760px){.gv{padding:60px 0}.gv-cols{grid-template-columns:1fr;gap:36px}}
/* Plans */
.pl{padding:88px 0}.pl-head{text-align:center;max-width:680px;margin:0 auto 40px}.pl-head p{color:var(--mut);margin:0;text-wrap:balance}
.plans{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;align-items:start}
@media (max-width:1000px){.plans{grid-template-columns:1fr 1fr}}@media (max-width:560px){.plans{grid-template-columns:1fr}.pl{padding:60px 0}}
.plan{background:#fff;border:1px solid var(--line);border-radius:22px;padding:26px 22px;position:relative}
.plan.pick{background:var(--plum);border-color:var(--plum);color:#efe4ef;box-shadow:0 24px 50px -24px #3b1f4acc}
.plan h3{font-size:28px;color:var(--plum)}.plan.pick h3,.plan.pick .price{color:#fff}
.badge{position:absolute;top:-13px;left:22px;background:var(--marigold);color:#2a1a00;border-radius:999px;padding:3px 12px;font-size:13px;font-weight:600;margin:0}
.price{font:400 40px/1.1 var(--pt-serif);color:var(--plum);margin:12px 0 2px}.price small{display:block;font:400 14px/1.4 var(--pt-sans);color:var(--mut);margin-top:4px}
.plan.pick .price small,.plan.pick .tag{color:#cdb9d2}
.tag{color:var(--mut);font-size:15px;margin:10px 0 0;padding-bottom:16px;border-bottom:1px solid var(--line)}.plan.pick .tag{border-color:#ffffff26}
.plan ul{list-style:none;padding:0;margin:16px 0 0;font-size:15px}
.plan li{position:relative;padding-left:26px;margin-bottom:9px;line-height:1.45}
.plan li::before{content:"";position:absolute;left:0;top:3px;width:16px;height:16px;border-radius:50%;background:#7a142414 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4.5 8.2l2.2 2.2 4.8-4.8' fill='none' stroke='%237a1424' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/16px no-repeat}
.plan.pick li::before{background:#f2a93b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4.5 8.2l2.2 2.2 4.8-4.8' fill='none' stroke='%233b1f4a' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/16px no-repeat}
.packcta{display:block;margin:28px auto 0;max-width:760px;text-align:center;background:var(--card);border:1px dashed var(--sindoor);border-radius:18px;padding:16px 20px;color:var(--ink);text-decoration:none;line-height:1.5}.packcta b{color:var(--plum)}.packcta span{display:block;color:var(--sindoor);font-weight:600;margin-top:4px;text-decoration:underline;text-underline-offset:3px}
/* Sign-up */
.st{background:var(--card);border-top:1px solid var(--line);padding:88px 0}
.st-in{display:grid;grid-template-columns:1fr minmax(0,500px);gap:56px;align-items:center}
.st-copy>p{color:var(--mut);font-size:18px;max-width:28em;margin:0 0 20px}
.ticks{list-style:none;padding:0;margin:0 0 28px}.ticks li{position:relative;padding-left:28px;margin-bottom:8px;font-weight:500}
.ticks li::before{content:"";position:absolute;left:0;top:4px;width:18px;height:18px;border-radius:50%;background:#7a142414 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4.5 8.2l2.2 2.2 4.8-4.8' fill='none' stroke='%237a1424' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/18px no-repeat}
.st-pics{display:flex;gap:10px;max-width:460px}.st-pics img{flex:1;min-width:0;height:150px;object-fit:cover;border-radius:16px;display:block}.st-pics img:nth-child(2){transform:translateY(16px)}
.start-card{padding:30px;border-radius:24px;background:#fff;box-shadow:0 30px 60px -36px #3b1f4a66}.start-card h3{font-size:30px;color:var(--plum);margin-bottom:16px}
@media (max-width:860px){.st{padding:60px 0}.st-in{grid-template-columns:1fr;gap:30px}.st-pics{display:none}.start-card{padding:22px}}
/* Reviews (shared block), questions, footer */
main .pt-reviews h2{font-family:var(--pt-serif)}.pt-reviews .pt-rv{border-color:var(--line);border-radius:20px}.pt-reviews .pt-rv blockquote{font:400 19px/1.45 var(--pt-serif);color:var(--plum)}
.qa{padding:40px 0 88px}.qa-in{display:grid;grid-template-columns:.8fr 1.2fr;gap:56px;align-items:start}
.qa-side{position:sticky;top:24px}.qa-side p{color:var(--mut)}
.qa details{border-bottom:1px solid var(--line)}.qa details:first-child{border-top:1px solid var(--line)}
.qa summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px;padding:18px 0;font-weight:600;font-size:17px;color:var(--plum)}
.qa summary::-webkit-details-marker{display:none}
.qa summary::after{content:"+";font:400 26px/0.9 var(--pt-sans);color:var(--sindoor);flex:none;transition:transform .2s}
.qa details[open] summary::after{transform:rotate(45deg)}
.qa details p{margin:0 0 18px;color:var(--mut);max-width:40em}
@media (max-width:860px){.qa{padding:24px 0 64px}.qa-in{grid-template-columns:1fr;gap:20px}.qa-side{position:static}}
.ft{background:var(--plum);color:#dccbe0;padding:34px 0 40px}
.ft-in{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap}
.ft .logo{color:#fff}.ft .logo img{background:var(--pt-cream);border-radius:8px;padding:3px}
.ft nav{display:flex;flex-wrap:wrap;gap:8px 24px}.ft nav a{color:#efe4ef;text-decoration:none}.ft nav a:hover{text-decoration:underline}
@media (max-width:860px){.ft{padding-bottom:110px}}
.gl{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 0;border-bottom:1px solid var(--line)}
`;

  const js = `
var SOURCE=${jsonScript(o.source)};
/* The face-sorting band: its people settle in once, when it scrolls into view. */
document.documentElement.classList.add("fxjs");
(function(){var fx=document.querySelector(".fx");if(!fx)return;if(!("IntersectionObserver" in window)){fx.classList.add("go");return}
 var io=new IntersectionObserver(function(es){if(es[0].isIntersecting){fx.classList.add("go");io.disconnect()}},{threshold:0.3});io.observe(fx)})();
/* Which link to the sample gallery people use (Meta custom event "SampleGalleryClick"); /photos/demo remembers the visit, and a sign-up says whether it saw the sample first. */
document.querySelectorAll("[data-demo]").forEach(function(a){a.addEventListener("click",function(){try{sessionStorage.setItem("pt-demo-from",a.dataset.demo)}catch(e){}if(window.ptTrack)ptTrack("SampleGalleryClick",{placement:a.dataset.demo})})});
document.querySelectorAll("[data-close]").forEach(function(b){b.onclick=function(){b.closest("dialog").close()}});
$("createForm").onsubmit=function(e){e.preventDefault();var btn=$("cGo");$("cErr").textContent="";btn.disabled=true;btn.textContent="Creating…";
 var saw=!!lsGet("pt-photos-saw-demo");
 api("create",{body:{names:$("cNames").value,email:$("cEmail").value,weddingDate:$("cDate").value||null,phone:$("cPhone").value,source:SOURCE,sawDemo:saw}})
 .then(function(r){lsSet("pt-photos:"+r.slug,r.token);if(window.ptTrack)ptTrack("CompleteRegistration",{currency:"INR",saw_sample:saw?"yes":"no"});setTimeout(function(){location.href="/p/"+r.slug+"/manage#k="+r.token},350)})
 .catch(function(err){$("cErr").textContent=err.message;btn.disabled=false;btn.textContent="Create my gallery"})};
$("signinBtn").onclick=function(){$("s1").hidden=false;$("s2").hidden=true;$("s3").hidden=true;$("signin").showModal();$("sEmail").focus()};
$("sSend").onclick=function(){$("sErr").textContent="";api("auth/start",{body:{email:$("sEmail").value}}).then(function(r){$("s1").hidden=true;$("s2").hidden=false;if(r.devCode)$("sCode").value=r.devCode;$("sCode").focus()}).catch(function(e){$("sErr").textContent=e.message})};
$("sEmail").onkeydown=function(e){if(e.key==="Enter")$("sSend").click()};
$("sCode").onkeydown=function(e){if(e.key==="Enter")$("sVerify").click()};$("sCode").oninput=function(){if(/^\\d{6}$/.test($("sCode").value.trim()))$("sVerify").click()};
$("sVerify").onclick=function(){$("sErr2").textContent="";api("auth/verify",{body:{email:$("sEmail").value,code:$("sCode").value}}).then(function(r){
 if(!r.galleries.length){$("sErr2").textContent="No gallery found for this email.";return}
 r.galleries.forEach(function(g){lsSet("pt-photos:"+g.slug,g.token)});
 if(r.galleries.length===1){location.href="/p/"+r.galleries[0].slug+"/manage";return}
 $("s2").hidden=true;$("s3").hidden=false;$("sList").innerHTML=r.galleries.map(function(g){return '<div class="gl"><b>'+esc(g.names)+'</b><a class="btn btn-p btn-s" href="/p/'+encodeURIComponent(g.slug)+'/manage">Open</a></div>'}).join("")
}).catch(function(e){$("sErr2").textContent=e.message})};
`;

  return page({
    title,
    description,
    canonical: `${o.site}/photos`,
    ogImage: `${o.site}/photos/og.jpg`,
    head: `<script type="application/ld+json">${jsonScript(faqLd)}</script>${jsonLdScript(appJsonLd({ name: "Pandora Wedding Photo Sharing", url: `${o.site}/photos`, description, category: "PhotographyApplication", offers: o.plans.map((p) => ({ name: p.name, price: p.price })) }))}${trackingScript("photos")}<style>${REVIEWS_CSS}</style><link rel="stylesheet" href="/photos-explainer/explainer.css"><script src="/photos-explainer/explainer.js" defer></script><link rel="stylesheet" href="/photos-explainer/guest-upload.css"><script src="/photos-explainer/guest-upload.js" defer></script>`,
    body,
    css,
    js,
    fonts: BRAND_HEAD,
  });
}

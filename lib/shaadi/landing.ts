import "server-only";
import { trackingScript } from "@/lib/tracking";
import { REVIEWS_CSS, reviewsHtml, type Review } from "@/lib/reviews";
import { stickyCtaHtml } from "@/lib/appPage";
import { pickVariant } from "@/lib/adVariants";
import { whatsappHref, type SupportWhatsApp } from "@/lib/supportWhatsApp";
import { BRAND_HEAD } from "@/lib/brand";
import type { Plan } from "@/lib/invites";
import { escapeHtml as esc } from "@/lib/escapeHtml";
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/** Every theme in the editor, with who it is made for. Colours follow the editor's own themes (each can be recoloured there). */
const THEMES = [
  { id: "rajwada", name: "Rajwada", tag: "Royal Hindu wedding", bg1: "#7a1424", bg2: "#3d0a12", tx: "#fbf0dc", hl: "#e8b54a" },
  { id: "darbar", name: "Darbar", tag: "Royal Indian · palace court", bg1: "#1d1d22", bg2: "#0b0b0e", tx: "#f5f2ea", hl: "#d4af5a" },
  { id: "jheel", name: "Jheel", tag: "Royal · lake palace at dusk", bg1: "#1b2a5e", bg2: "#0f1a3d", tx: "#eef2ff", hl: "#f4e3a8" },
  { id: "mahal", name: "Mahal", tag: "Palace · scratch the date", bg1: "#fbd6cf", bg2: "#fdeee0", tx: "#6b2f57", hl: "#b8456a" },
  { id: "shahi", name: "Shahi", tag: "Jharokha · reel style", bg1: "#1fa3a8", bg2: "#07304a", tx: "#f6e7c2", hl: "#f0c04a" },
  { id: "mandir", name: "Mandir", tag: "Temple garden · reel style", bg1: "#8fd0ea", bg2: "#d8f0c8", tx: "#2f4a3a", hl: "#d6263f" },
  { id: "utsav", name: "Utsav", tag: "Arch door · reel style", bg1: "#fde7c7", bg2: "#f6b26b", tx: "#5a1a2e", hl: "#c2410c" },
  { id: "nikah", name: "Mehrab", tag: "Muslim · Nikah", bg1: "#0f3b33", bg2: "#082621", tx: "#f3ecd8", hl: "#e0c068" },
  { id: "gulzar", name: "Gulzar", tag: "Muslim · Mughal garden, Walima", bg1: "#fdfbf6", bg2: "#e2ede4", tx: "#173d28", hl: "#124a2e" },
  { id: "sikh", name: "Anand", tag: "Sikh · Anand Karaj", bg1: "#fff1dc", bg2: "#ffd29a", tx: "#6b1f2a", hl: "#e0672a" },
  { id: "rangeelo", name: "Rangeelo", tag: "Gujarati · bandhani, mirror work", bg1: "#8a1650", bg2: "#53092f", tx: "#fff1f3", hl: "#f0c36a" },
  { id: "paithani", name: "Paithani", tag: "Marathi · silk and peacocks", bg1: "#5b1b5e", bg2: "#3a0f3d", tx: "#fcf0fb", hl: "#efc77a" },
  { id: "temple", name: "Kasavu", tag: "South Indian · Kerala", bg1: "#fbf6e9", bg2: "#f1e3bb", tx: "#3d2a10", hl: "#b8860b" },
  { id: "kolam", name: "Kolam", tag: "Tamil · kolam and mango leaves", bg1: "#fbf1de", bg2: "#f1dfbd", tx: "#4a2a22", hl: "#5e0f20" },
  { id: "bengali", name: "Shubho", tag: "Bengali · alpona", bg1: "#fffdf8", bg2: "#fff1dc", tx: "#7a1424", hl: "#c8102e" },
  { id: "sagar", name: "Sagar", tag: "Beach · destination wedding", bg1: "#fde9d9", bg2: "#cfe7e3", tx: "#12403c", hl: "#0e4a47" },
  { id: "boho", name: "Boho", tag: "Modern boho · pampas", bg1: "#fbf5ee", bg2: "#f3dcc7", tx: "#5a3210", hl: "#b4501a" },
  { id: "christian", name: "Chapel", tag: "Christian · church wedding", bg1: "#fbf8f3", bg2: "#efe2e7", tx: "#3b2a3a", hl: "#a0526b" },
  { id: "floral", name: "Phool", tag: "Garden florals", bg1: "#fdf1ec", bg2: "#f6d7cf", tx: "#6b2236", hl: "#c0475e" },
  { id: "starry", name: "Sitara", tag: "Starry night", bg1: "#2a1f4f", bg2: "#0d1433", tx: "#f3ecff", hl: "#f0c04a" },
  { id: "retro", name: "Filmy", tag: "Retro Bollywood poster", bg1: "#f2c14e", bg2: "#e8a93a", tx: "#2b1a35", hl: "#c0392b" },
  { id: "minimal", name: "Minimal", tag: "Modern and simple", bg1: "#fbfaf7", bg2: "#f1eee6", tx: "#1a1a1a", hl: "#8a6d3b" },
  { id: "jalrang", name: "Jalrang", tag: "Watercolour · guests paint it in", bg1: "#fbf6ee", bg2: "#f6d2c8", tx: "#463a44", hl: "#d9707f" },
  { id: "roshni", name: "Roshni", tag: "Evening · light a diya, lanterns", bg1: "#241a46", bg2: "#0d0b1f", tx: "#fbeedb", hl: "#f2c46d" },
  { id: "safar", name: "Safar", tag: "A train ticket for every guest", bg1: "#f6eddb", bg2: "#e7d8b8", tx: "#1f2a44", hl: "#b23a2e" },
  { id: "khel", name: "Khel", tag: "A game, a reel and an invite in one", bg1: "#2d1160", bg2: "#a32c79", tx: "#fff3d6", hl: "#f7c545" },
  { id: "baraat", name: "Baraat", tag: "A driving game, a reel and an invite", bg1: "#4d1a5e", bg2: "#b8405f", tx: "#fff3d6", hl: "#ffc93c" },
  { id: "udaan", name: "Udaan", tag: "Fly the love letter over the rooftops", bg1: "#10406a", bg2: "#1f7a8c", tx: "#fff3d6", hl: "#ffb27a" },
  { id: "haveli", name: "Haveli", tag: "Build the house, floor by floor", bg1: "#7a3a2c", bg2: "#d9705c", tx: "#fff3d6", hl: "#f9bf3b" },
];


const FAQ: [string, string][] = [
  ["Do I pay before I start?", "No. Design the whole invite for free and see exactly how guests will see it. You pay only when you want to publish it on your own link."],
  ["Can I try the link before I pay?", "Yes. The editor makes a free preview link you can open on your phone or send to close family to check. It has a Pandora Templates watermark and does not save replies. When you pay, the watermark goes and your final link is ready."],
  ["How do guests open it?", "It is a link, like pandoratemplates.com/i/aditi-kabir. Send it on WhatsApp, Instagram or SMS. Guests don't need an app or an account."],
  ["Can I change things after sending it?", "Yes. Change a venue, a time or a photo whenever you like. Everyone who opens the link sees the latest version."],
  ["Can some guests see only some functions?", "On Premium and Royal, yes. Keep the Haldi for family only and send everyone else the Sangeet and the wedding."],
  ["Which languages can I write it in?", "Hindi or English. Pick one in the editor and the invite's words (the greeting, the RSVP, the countdown) change to it."],
  ["Can I use it with the wedding planner?", "Yes. Every Pandora wedding planner has a Wedding Invite page with this same editor inside it. Design it there for free, choose which family members may edit it, and RSVPs land straight in your guest list. Publishing still needs a plan, or the Shaadi Pack."],
];

/** The wedding invite maker's landing page (/shaadi). `qs` is the visitor's query string, passed on to the editor links. */
export function landingHtml(opts: { plans: Plan[]; banner: string; months: number; site: string; qs: string; reviews?: Review[]; v?: string | null; pack?: { on: boolean; price: number } | null; whatsapp?: SupportWhatsApp | null }) {
  const hero = pickVariant("invites", opts.v).headline;
  const proof = (opts.reviews ?? []).filter((r) => r.quote.length <= 140).sort((a, b) => a.quote.length - b.quote.length)[0];
  // NEXT_PUBLIC_SITE_URL may end in "/": without this the addresses read ".com//shaadi".
  const site = opts.site.replace(/\/+$/, "");
  const create = "/shaadi/create" + (opts.qs ? "?" + opts.qs : "");
  const t0 = THEMES[0];
  const withTheme = (id: string) => "/shaadi/create?" + (opts.qs ? opts.qs + "&" : "") + "theme=" + id;
  const plans = opts.plans
    .map(
      (p) => `<section class="plan${p.badge ? " plan--pick" : ""}">
  <h3>${esc(p.name)}</h3>${p.badge ? `<p class="badge">${esc(p.badge)}</p>` : ""}
  <p class="price">${inr(p.price)}</p>
  <p class="tag">${esc(p.tagline)}</p>
  <ul>${p.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
  <a class="btn ${p.badge ? "btn-p" : "btn-l"}" href="${esc(create)}">Choose ${esc(p.name)}</a>
</section>`,
    )
    .join("");
  const from = Math.min(...opts.plans.map((p) => p.price));
  const title = "Wedding Invite Maker: digital invitations with RSVP | Pandora Templates";
  const description =
    "Make a digital wedding invitation online: every function with its date, venue and map, RSVPs, photos and music. Share it on WhatsApp in minutes.";
  const ld = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Pandora Wedding Invite Maker",
    url: site + "/shaadi",
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Any",
    offers: { "@type": "AggregateOffer", priceCurrency: "INR", lowPrice: from, highPrice: Math.max(...opts.plans.map((p) => p.price)) },
  };
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };

  return `<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(site)}/shaadi">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(site)}/shaadi"><meta property="og:image" content="${esc(site)}/og/shaadi.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:site_name" content="Pandora Templates"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#7a1424">
<link rel="icon" href="/icon.svg">
${BRAND_HEAD}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<script type="application/ld+json">${JSON.stringify(faqLd).replace(/</g, "\\u003c")}</script>
<style>
:root{--paper:var(--pt-cream);--card:var(--pt-paper);--ink:var(--pt-charcoal);--mut:var(--pt-muted);--line:var(--pt-line);--plum:var(--pt-plum);--sindoor:#7a1424;--marigold:var(--pt-marigold);--mehndi:var(--pt-teal);--pt-accent:#7a1424;
 --bg1:${t0.bg1};--bg2:${t0.bg2};--tx:${t0.tx};--hl:${t0.hl}}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important;animation:none!important}}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.65 var(--pt-sans)}
a{color:var(--sindoor)}
:focus-visible{outline:3px solid var(--marigold);outline-offset:3px;border-radius:6px}
.w{max-width:1120px;margin:0 auto;padding:0 22px}
h1,h2,h3{font-family:var(--pt-serif);font-weight:400;line-height:1.1;margin:0;color:var(--plum)}
h2{font-size:clamp(32px,4.2vw,48px);margin-bottom:18px}
p{margin:0 0 14px}

/* top bar */
.top{display:flex;align-items:center;justify-content:space-between;padding:18px 0}
.logo{display:flex;align-items:center;gap:10px;color:var(--plum);text-decoration:none;font:400 21px var(--pt-serif)}
.logo img{width:30px;height:30px}
@media (max-width:420px){.logo{font-size:18px}}
.top nav{display:flex;gap:22px;align-items:center}
.top nav a:not(.btn){color:var(--ink);text-decoration:none;font-weight:500}
.top nav a:not(.btn):hover{color:var(--sindoor)}
@media (max-width:720px){.top nav a.hide-s{display:none}}

.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 26px;border-radius:999px;font:600 16px var(--pt-sans);text-decoration:none;border:2px solid transparent;cursor:pointer;white-space:nowrap}
.btn-p{background:var(--sindoor);color:#fff}
.btn-p:hover{background:#5e0f1b}
.btn-g{border-color:var(--sindoor);color:var(--sindoor);background:transparent}
.btn-g:hover{background:#7a14240d}
.btn-s{min-height:44px;padding:0 18px;font-size:15px}
.btn-l{border-color:#fbf0dc88;color:#fbf0dc;background:transparent}
.btn-l:hover{background:#fbf0dc1a}

/* returning couple */
.back{display:none;position:fixed;left:12px;right:12px;bottom:12px;z-index:70;background:var(--mehndi);color:#fff;border-radius:16px;box-shadow:var(--pt-shadow);max-width:640px;margin:0 auto}
.has-back .back{display:block}.has-back .pt-sticky{display:none}
.bx{background:none;border:0;color:#fff;font-size:24px;line-height:1;cursor:pointer;min-width:44px;min-height:44px}
.back .w{display:flex;gap:14px;align-items:center;justify-content:space-between;padding-top:10px;padding-bottom:10px;flex-wrap:wrap}
.back a{color:#fff;font-weight:600}

.banner{background:var(--marigold);color:var(--pt-charcoal);text-align:center;padding:8px 16px;font-weight:500}

/* hero */
.hero{display:grid;grid-template-columns:1.05fr .95fr;gap:48px;align-items:center;padding:36px 0 72px}
.hero h1{font-size:clamp(42px,5.8vw,72px);letter-spacing:-.01em}
.hero .lead{font-size:19px;color:var(--mut);max-width:30em;margin:22px 0 30px}
.ctas{display:flex;gap:12px;flex-wrap:wrap}
.small{font-size:15px;color:var(--mut);margin-top:16px}
@media (max-width:900px){.hero{grid-template-columns:1fr;gap:36px;padding-top:12px}}
/* phones: smaller type so the buttons and the top of the invite both fit on the first screen */
@media (max-width:600px){.hero{gap:16px;padding:4px 0 48px}.hero h1{font-size:36px}.hero .lead{font-size:16px;margin:14px 0 20px}.small{font-size:13.5px;margin-top:10px}.phone{width:250px}}
.proof{font-size:14px;color:var(--ink);margin-top:14px;max-width:32em}.proof b{color:var(--plum)}
.packcta{display:block;margin:24px auto 0;max-width:780px;text-align:center;background:#ffffff14;border:1px dashed currentColor;border-radius:18px;padding:16px 20px;color:inherit;text-decoration:none;line-height:1.5}.packcta span{display:block;font-weight:600;margin-top:4px;text-decoration:underline}
.live{font-weight:600;color:var(--sindoor);text-decoration:none}.live:hover{text-decoration:underline}

/* the phone */
.stage{display:flex;flex-direction:column;align-items:center;gap:18px}
.phone{width:300px;max-width:82vw;aspect-ratio:9/18.5;border-radius:44px;padding:11px;background:#1d1416;box-shadow:0 40px 70px -30px #3d0a1288,0 0 0 1px #00000020}
.scr{position:relative;height:100%;border-radius:34px;overflow:hidden;background:linear-gradient(170deg,var(--bg1),var(--bg2));color:var(--tx);text-align:center;padding:46px 20px 18px;transition:background .5s,color .5s;display:flex;flex-direction:column;align-items:center}
.scr::before{content:"";position:absolute;left:50%;top:-110px;width:330px;height:330px;transform:translateX(-50%);border-radius:50%;
 background:repeating-conic-gradient(from 0deg,var(--hl) 0 4deg,transparent 4deg 15deg);opacity:.16;-webkit-mask:radial-gradient(circle,transparent 38%,#000 39%,#000 70%,transparent 71%);mask:radial-gradient(circle,transparent 38%,#000 39%,#000 70%,transparent 71%);transition:background .5s}
.scr>*{position:relative}
.ganesh{font-size:13px;color:var(--hl);letter-spacing:.04em;margin-bottom:8px;transition:color .5s}
.inv{font-size:14px;opacity:.85}
.names{font-family:var(--pt-serif);font-size:38px;line-height:1.04;margin:10px 0 6px}
.names i{display:block;font-size:22px;color:var(--hl);font-style:italic;transition:color .5s}
.date{font-size:14px;border-top:1px solid currentColor;border-bottom:1px solid currentColor;padding:4px 14px;margin:6px 0 14px;opacity:.9}
.fns{width:100%;list-style:none;margin:0;padding:0;text-align:left;font-size:13px}
.fns li{display:flex;justify-content:space-between;gap:8px;padding:7px 4px;border-bottom:1px solid color-mix(in srgb,var(--tx) 22%,transparent)}
.fns b{font-weight:600}
.cd{display:flex;gap:8px;justify-content:center;margin:16px 0 0;font-size:10px;text-transform:uppercase;letter-spacing:.08em}
.cd span{display:flex;flex-direction:column;align-items:center;min-width:52px;padding:7px 4px;border-radius:12px;border:1px solid color-mix(in srgb,var(--tx) 30%,transparent)}
.cd b{font:400 22px/1.1 var(--pt-serif);letter-spacing:0;color:var(--hl);transition:color .5s}
.venue{font-size:12px;opacity:.85;margin:12px 0 14px}
.rsvp{margin-top:auto;width:100%;border-radius:999px;padding:10px;background:var(--hl);color:var(--bg2);font-weight:600;font-size:14px;transition:background .5s,color .5s}
.swatches{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.more-th{display:block;text-align:center;margin-top:10px;color:var(--sindoor);font-weight:600;font-size:15px;text-decoration:none}
.sw{width:44px;height:44px;border-radius:50%;border:3px solid var(--card);box-shadow:0 0 0 1px var(--line);cursor:pointer;padding:0}
.sw[aria-pressed="true"]{box-shadow:0 0 0 2px var(--sindoor)}
.swlabel{font-size:15px;color:var(--mut);margin:0}

/* steps */
.band{background:var(--card);border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:76px 0}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:36px;list-style:none;padding:0;margin:34px 0 0;counter-reset:s}
.steps li{counter-increment:s}
.steps li::before{content:counter(s);display:block;font-family:var(--pt-serif);font-size:60px;line-height:1;color:var(--sindoor);margin-bottom:6px}
.steps h3{font-size:28px;margin-bottom:8px}
.steps p{color:var(--mut)}
@media (max-width:760px){.steps{grid-template-columns:1fr;gap:22px}}

/* features */
.feat{padding:80px 0}
.flist{display:grid;grid-template-columns:1fr 1fr;gap:6px 56px;margin-top:28px}
.flist div{padding:18px 0;border-top:1px solid var(--line)}
.flist h3{font-size:25px;margin-bottom:4px}
.flist p{color:var(--mut);margin:0}
@media (max-width:760px){.flist{grid-template-columns:1fr}}

/* pricing */
.pricing{padding:80px 0;background:var(--sindoor);color:#fbf0dc}
.pricing h2,.pricing h3{color:#fff}.plan--pick h3{color:var(--sindoor)}
.pricing .intro{max-width:36em;opacity:.9}
.plans{display:grid;grid-template-columns:repeat(${Math.max(1, opts.plans.length)},1fr);gap:22px;margin-top:34px;align-items:stretch}
.plan ul{flex:1}
.plan{border:1px solid #fbf0dc55;border-radius:22px;padding:26px;display:flex;flex-direction:column;height:100%}
.plan .btn{margin-top:22px;width:100%}
.plan--pick{background:#fbf0dc;color:var(--ink);border-color:transparent}
.plan h3{font-size:30px}
.badge{display:inline-block;background:var(--marigold);color:var(--ink);border-radius:999px;padding:0 12px;font-size:14px;font-weight:600;margin:8px 0 0}
.price{font-family:var(--pt-serif);font-size:46px;margin:10px 0 0;line-height:1}
.tag{opacity:.85}
.plan ul{padding-left:20px;margin:12px 0 0}
.plan li{margin:6px 0}
.plan--pick .btn-p{background:var(--sindoor);color:#fff}
@media (max-width:860px){.plans{grid-template-columns:1fr}}

/* theme gallery */
.gal{padding:80px 0 20px}
.gal .intro{color:var(--mut);max-width:38em}
.tgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-top:30px}
.tcard{display:flex;flex-direction:column;gap:12px;text-decoration:none;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:22px;padding:12px;box-shadow:var(--pt-shadow);transition:transform .2s}
.tcard:hover{transform:translateY(-3px)}
.tprev{position:relative;aspect-ratio:4/3;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12px}
.tprev small{font-size:11px;letter-spacing:.1em;text-transform:uppercase;opacity:.85}
.tprev strong{font:400 32px/1.05 var(--pt-serif);margin:6px 0}
.tprev em{font-size:12px;font-style:normal;border-top:1px solid currentColor;border-bottom:1px solid currentColor;padding:2px 10px;opacity:.9}
.tmeta{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:2px 6px 4px}
.tmeta b{font:400 22px var(--pt-serif);color:var(--plum)}
.tmeta span{color:var(--sindoor);font-weight:600;font-size:15px}
.tmeta{flex-wrap:wrap}.ttag{flex-basis:100%;order:3;color:var(--mut);font-size:13px;margin-top:-4px}
@media (max-width:860px){.tgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:520px){.tgrid{gap:12px}.tcard{padding:8px;border-radius:16px}.tprev{aspect-ratio:1}.tprev strong{font-size:22px}.tprev small,.tprev em{font-size:10px}.tmeta{flex-direction:column;align-items:flex-start;gap:0}.tmeta b{font-size:19px}.tmeta span{font-size:13px}.ttag{flex-basis:auto;max-width:100%;margin-top:2px}}

/* faq */
.faq{padding:80px 0}
.faq .w{max-width:780px}
details{border-top:1px solid var(--line);padding:16px 0}
details:last-of-type{border-bottom:1px solid var(--line)}
summary{cursor:pointer;font-weight:600;font-size:18px;color:var(--plum);list-style:none;display:flex;justify-content:space-between;gap:16px}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";color:var(--sindoor);font-size:24px;line-height:1}
details[open] summary::after{content:"−"}
details p{color:var(--mut);margin:10px 0 0}

.end{padding:20px 0 90px;text-align:center}
.end h2{max-width:14em;margin:0 auto 22px}
footer{border-top:1px solid var(--line);padding:26px 0 40px;font-size:15px;color:var(--mut)}
footer .w{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
footer a{color:var(--mut)}
${REVIEWS_CSS}</style>${trackingScript("invites")}</head>
<body>
<div class="back" id="back" role="region" aria-label="Your invite"><div class="w"><span id="backtx">You have an invite in progress on this device.</span><a id="backlink" href="${esc(create)}">Continue my invite</a><button type="button" class="bx" aria-label="Close" onclick="document.body.classList.remove('has-back')">×</button></div></div>
${opts.banner ? `<div class="banner">${esc(opts.banner)}</div>` : ""}
<div class="w">
<header class="top">
  <a class="logo" href="/"><img src="/icon.svg" alt="" width="30" height="30">Pandora Templates</a>
  <nav><a class="hide-s" href="#themes">Themes</a><a class="hide-s" href="#how">How it works</a><a class="hide-s" href="#prices">Prices</a><a class="btn btn-p btn-s" href="${esc(create)}">Make my invite</a></nav>
</header>

<main>
<section class="hero">
  <div>
    <h1>${esc(hero.h)}</h1>
    <p class="lead">${esc(hero.p)}</p>
    <div class="ctas"><a class="btn btn-p" href="${esc(create)}">Start designing, free</a><a class="btn btn-g" href="#prices">See prices</a></div>
    <p class="small">Free to design. Pay once to publish, from ${inr(from)}. No app needed for you or your guests.</p>
    ${proof ? `<p class="proof">“${esc(proof.quote)}” <b>${esc(proof.name)}</b>${proof.detail ? ` · ${esc(proof.detail)}` : ""}</p>` : ""}
  </div>
  <div class="stage">
    <div class="phone" aria-label="A sample invite"><div class="scr">
      <div class="ganesh">॥ श्री गणेशाय नमः ॥</div>
      <div class="inv">With the blessings of our families, we invite you to</div>
      <div class="names">Aditi<i>and</i>Kabir</div>
      <div class="date">14 February 2027, Jaipur</div>
      <ul class="fns">
        <li><b>Haldi</b><span>12 Feb, 10 am</span></li>
        <li><b>Mehendi</b><span>12 Feb, 4 pm</span></li>
        <li><b>Sangeet</b><span>13 Feb, 7 pm</span></li>
        <li><b>Pheras</b><span>14 Feb, 8 pm</span></li>
      </ul>
      <div class="cd" aria-hidden="true"><span><b>72</b>days</span><span><b>14</b>hours</span><span><b>36</b>mins</span></div>
      <div class="venue">Rambagh Gardens, Jaipur · Map</div>
      <div class="rsvp">Will you join us? RSVP</div>
    </div></div>
    <p class="swlabel" id="swname">Theme: ${esc(t0.name)}</p>
    <a class="live" href="${esc(withTheme(t0.id))}">Open the live sample invite →</a>
    <div class="swatches" role="group" aria-label="Try a theme">
      ${THEMES.slice(0, 8).map((t, i) => `<button type="button" class="sw" aria-pressed="${i === 0}" aria-label="${esc(t.name)} theme" data-t='${esc(JSON.stringify(t))}' style="background:linear-gradient(135deg,${t.bg1} 50%,${t.hl} 50%)"></button>`).join("")}
    </div>
    <a class="more-th" href="#themes">See all ${THEMES.length} themes →</a>
  </div>
</section>
</main>
</div>

<section class="band" id="how"><div class="w">
  <h2>Three steps to send it</h2>
  <ol class="steps">
    <li><h3>Fill in your details</h3><p>Your names, families and each function with its time and venue. A map pin is added for every place.</p></li>
    <li><h3>Make it yours</h3><p>Pick a theme and colours, add your photos and a song. You see the guest view as you type.</p></li>
    <li><h3>Publish and share</h3><p>Choose your link, pay once and send it on WhatsApp. Print the QR code on your cards too.</p></li>
  </ol>
</div></section>

<section class="feat"><div class="w">
  <h2>Everything guests ask you, answered in the invite</h2>
  <div class="flist">
    <div><h3>Every function, its own page</h3><p>Haldi, Mehendi, Sangeet, Pheras, Reception. Each with time, venue, dress code and directions.</p></div>
    <div><h3>RSVPs without phone calls</h3><p>Guests tap to reply and say how many are coming. You see the headcount for each function.</p></div>
    <div><h3>The right functions for the right guests</h3><p>Send family a link with the Haldi, and friends a link with the Sangeet and the wedding.</p></div>
    <div><h3>In Hindi or English</h3><p>Pick one, and the greeting, the RSVP and the countdown are all written in it.</p></div>
    <div><h3>Change it any time</h3><p>Venue moved? Update it once and everyone who opens the link sees the new one.</p></div>
    <div><h3>A PDF card too</h3><p>Every plan includes <a href="/pdf-invites">PDF invites</a>: illustrated cards for your functions, with buttons for directions, the calendar and the RSVP.</p></div>
    <div><h3>A reel for your status</h3><p>The four game themes come with a reel you can save as a video, on every plan. On Royal, every theme does.</p></div>
    <div><h3>A game your guests can play</h3><p>Pick Khel, Baraat, Udaan or Haveli and one invite becomes three: a one-tap game that gives away your date bit by bit, a reel you can save as a video, and the invitation page. All three are in every plan.</p></div>
    <div><h3>A guest app, with nothing to download</h3><p>Make your invite in the <a href="/planner#lp-guestapp">wedding planner</a> and every family can also get its own wedding app: their functions, stay, a camera, chat and games.</p></div>
    <div><h3>Try the link before you pay</h3><p>Make a free preview link and open it on your phone, or send it to close family to check.</p></div>
  </div>
</div></section>

<section class="gal" id="themes"><div class="w">
  <h2>${THEMES.length} looks, for every kind of wedding</h2>
  <p class="intro">Hindu, Sikh, Muslim, Christian, Bengali, Gujarati, Marathi, Tamil and Kerala weddings, royal palace and beach looks, plus reel-style themes with scenes that move. Newest: a watercolour guests paint with a tap, an evening lit by a diya, a train ticket in each guest’s name, and four you can play as a game. Each one opens the editor with a sample invite already filled in, so you can scroll it on a phone before you type a word. Colours, fonts and music can all be changed.</p>
  <div class="tgrid">
    ${THEMES.map((t) => `<a class="tcard" href="${esc(withTheme(t.id))}"><div class="tprev" style="background:linear-gradient(170deg,${t.bg1},${t.bg2});color:${t.tx}"><small style="color:${t.hl}">Save the date</small><strong>Aanya <span style="color:${t.hl}">&amp;</span> Rohan</strong><em>14 February 2027</em></div><div class="tmeta"><b>${esc(t.name)}</b><small class="ttag">${esc(t.tag)}</small><span>Try this theme →</span></div></a>`).join("")}
  </div>
  <p class="intro">Not a wedding? The same editor makes invites for a <a href="/function-invites">roka, engagement, godh bharai, naamkaran, griha pravesh, birthday, anniversary or puja</a>.</p>
</div></section>

<section class="pricing" id="prices"><div class="w">
  <h2>Pay once, when you publish</h2>
  <p class="intro">Design as long as you like for free. Your invite stays live for ${opts.months} months after you publish. Upgrade later and pay only the difference.</p>
  <div class="plans">${plans}</div>
  ${opts.pack?.on ? `<a class="packcta" href="/shaadi-pack"><b>Planning the whole wedding?</b> The Shaadi Pack gives you the online planner, this invite on Premium (website and PDF) and a photo gallery for ${inr(opts.pack.price)}, in one payment. Your guest list fills the invite, and RSVPs come back into it. <span>See the Shaadi Pack →</span></a>` : ""}
</div></section>

${reviewsHtml(opts.reviews ?? [], "Couples who sent theirs")}
<section class="faq"><div class="w">
  <h2>Questions couples ask</h2>
  ${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}
</div></section>

<section class="end" data-pt-final><div class="w">
  <h2>Your guests are waiting for the date. Send it to them.</h2>
  <a class="btn btn-p" href="${esc(create)}">Make my invite</a>
</div></section>

${stickyCtaHtml("Make my invite, free", create, { bg: "var(--sindoor)", fg: "#fff" })}
<footer><div class="w">
  <span>Pandora Templates</span>
  <span><a href="/planner">Wedding planner</a>, <a href="/wedding-planner-spreadsheet">Planner spreadsheet</a>, <a href="/stays">Stays</a>, <a href="/contact">Contact</a>, <a href="/refund">Refunds</a>${opts.whatsapp ? `, <a href="${esc(whatsappHref(opts.whatsapp))}" target="_blank" rel="noopener">WhatsApp us</a>` : ""}</span>
</div></footer>

<script>
(function(){
  var root=document.documentElement,label=document.getElementById("swname"),btns=document.querySelectorAll(".sw");
  btns.forEach(function(b){b.addEventListener("click",function(){
    var t=JSON.parse(b.getAttribute("data-t"));
    ["bg1","bg2","tx","hl"].forEach(function(k){root.style.setProperty("--"+k,t[k])});
    btns.forEach(function(x){x.setAttribute("aria-pressed",x===b?"true":"false")});
    label.textContent="Theme: "+t.name;
    var live=document.querySelector(".live");if(live)live.href=live.href.replace(/theme=[a-z]+/,"theme="+t.id);
  })});
  /* A couple who already started an invite on this device goes straight back to it. */
  try{
    var c=JSON.parse(localStorage.getItem("shaadi")||"{}"),keys=JSON.parse(localStorage.getItem("shaadi.keys")||"{}");
    var slug=c&&c.slug&&c.token?c.slug:Object.keys(keys)[0];
    if(slug){
      document.getElementById("backlink").href="/i/"+encodeURIComponent(slug)+"/edit";
      document.body.classList.add("has-back");
    }
  }catch(e){}
})();
</script>
</body></html>`;
}

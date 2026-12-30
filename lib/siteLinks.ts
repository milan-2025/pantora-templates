/**
 * The site's link map in one place: the four categories, the apps that live outside the admin
 * (planner, invite maker, photos, workout, CRM, HostBook, Stays), and old addresses that now redirect.
 *
 * Used by next.config.ts (redirects), the footer, the homepage "Our products" block, product pages,
 * the sitemap and robots.txt. Keep it free of server-only imports and "@/" paths: next.config.ts imports it.
 */

/** The four areas the site is organised by. Each has its own page (url) and accent colour on the shared plum/cream base. */
export type CategoryKey = "weddings" | "self-improvement" | "business" | "hospitality";

export type Category = {
  key: CategoryKey;
  label: string;
  url: string;
  /** Short line for tiles and the menu. */
  tagline: string;
  /** One or two sentences for the category page and its search description. */
  description: string;
  /** Accent colour (text on light backgrounds passes WCAG AA) and a soft tint for backgrounds. */
  accent: string;
  tint: string;
  /** lucide icon name (see components/ui/FeatureIcon). */
  icon: string;
  /** A page that gathers every app and free tool of the category, when it has one (the menu links it instead of listing each tool). */
  hub?: { label: string; url: string };
};

export const CATEGORIES: readonly Category[] = [
  {
    key: "weddings",
    label: "Weddings & Events",
    url: "/weddings",
    tagline: "Plan, invite and remember",
    description: "Plan the wedding with your whole family, send digital invites with RSVPs, share every photo in one link, or start with a planner sheet.",
    accent: "#A23A2F",
    tint: "#F8E1DD",
    icon: "CalendarHeart",
    hub: { label: "All wedding apps & free tools", url: "/wedding-tools" },
  },
  {
    key: "self-improvement",
    label: "Self-Improvement",
    url: "/self-improvement",
    tagline: "Build habits that stick",
    description: "Workout challenges with a daily plan, streaks and friends to keep you going, and trackers for Excel and Google Sheets.",
    accent: "#2A6E45",
    tint: "#DFF0E4",
    icon: "Dumbbell",
  },
  {
    key: "business",
    label: "Business Software",
    url: "/business",
    tagline: "Follow up every lead",
    description: "Software for small sales teams, builders and brokers: every lead called, every follow-up on time, site visits tracked and reports on which ads pay off.",
    accent: "#3F4BA8",
    tint: "#E3E6F7",
    icon: "Users",
  },
  {
    key: "hospitality",
    label: "Hosts & Hospitality",
    url: "/hospitality",
    tagline: "Run your stays with less work",
    description: "Tools for Airbnb hosts and small hospitality businesses: guest register and check-in, bookings, cleaning and profit, plus holiday homes to book directly.",
    accent: "#94491F",
    tint: "#F7E4D8",
    icon: "House",
  },
];

export const categoryByKey = (key: string | null | undefined): Category | undefined => CATEGORIES.find((c) => c.key === key);

export type LandingPage = {
  /** Stable id, used by the homepage block to pick and order cards. */
  key: "planner" | "planner-pro" | "invites" | "pdf-invites" | "function-invites" | "photos" | "shaadi-pack" | "stays" | "hostbook" | "crm" | "crm-real-estate" | "workout";
  label: string;
  url: string;
  /** One or two sentences for cards and link titles. */
  description: string;
  /** Button text on cards. */
  cta: string;
  /** lucide icon name (see components/ui/FeatureIcon). */
  icon: string;
  category: CategoryKey;
  /** The free or price terms in a few words, shown on category page cards. */
  offer: string;
  /** A 1200×630 picture of the app (its share image), shown on category page cards. */
  shot: string;
};

/** The apps (software) that live outside the admin, in the order they are shown. */
export const LANDING_PAGES: readonly LandingPage[] = [
  {
    key: "planner",
    label: "Online Wedding Planner",
    url: "/planner",
    description: "Guests and RSVPs, budget, vendors, payments, stay and shagun in one app your whole family can share, with the invite editor, a guest app and a free photo gallery built in.",
    cta: "Start free trial",
    icon: "CalendarHeart",
    category: "weddings",
    offer: "Free trial, no card needed",
    shot: "/planner/lp/og.jpg",
  },
  {
    key: "invites",
    label: "Wedding Invite Maker",
    url: "/shaadi",
    description: "Design a beautiful digital wedding invite with RSVPs, maps and music, and share it on WhatsApp.",
    cta: "Make your invite",
    icon: "Mail",
    category: "weddings",
    offer: "Design free, pay only to share",
    shot: "/shaadi/og.jpg",
  },
  {
    key: "pdf-invites",
    label: "PDF Wedding Invites",
    url: "/pdf-invites",
    description: "Illustrated PDF invitation cards for every function. Guests tap them for directions, their calendar and to RSVP.",
    cta: "Make your PDF invite",
    icon: "FileText",
    category: "weddings",
    offer: "Design free, pay only to share",
    shot: "/pdf-invites/lp/og.jpg",
  },
  {
    key: "function-invites",
    label: "Roka, Baby Shower & Griha Pravesh Invites",
    url: "/function-invites",
    description: "WhatsApp invites for the smaller functions: roka, engagement, godh bharai, naamkaran, griha pravesh, birthdays, anniversaries and pujas, with RSVP and map.",
    cta: "Pick a function",
    icon: "Gift",
    category: "weddings",
    offer: "Design free, pay only to share",
    shot: "/shaadi/occasions/og.jpg",
  },
  {
    key: "photos",
    label: "Wedding Photo Sharing",
    url: "/photos",
    description: "Every wedding photo and video in one private link, with albums per function, a QR code for the venue and guest uploads.",
    cta: "Start free",
    icon: "Image",
    category: "weddings",
    offer: "Free plan to start",
    shot: "/photos/og.jpg",
  },
  {
    key: "shaadi-pack",
    label: "Shaadi Pack",
    url: "/shaadi-pack",
    description: "The planner, the wedding invite (website and PDF) and the photo gallery together, for one price: plan it, invite everyone, then share every photo.",
    cta: "See the pack",
    icon: "Gift",
    category: "weddings",
    offer: "Planner, invite and photos for one price",
    shot: "/planner/lp/desktop.webp",
  },
  {
    key: "workout",
    label: "Pandora Workout",
    url: "/workout",
    description: "9 to 100-day workout challenges with a daily plan, guided workouts, streaks, gifts and friends to keep you going.",
    cta: "Start free",
    icon: "Dumbbell",
    category: "self-improvement",
    offer: "Start a challenge free",
    shot: "/workout/og.jpg",
  },
  {
    key: "crm",
    label: "LeadFlow CRM",
    url: "/crm-software",
    description: "Turn Meta ad leads into customers: follow-up reminders, one-tap WhatsApp and team reports.",
    cta: "Try it free",
    icon: "Users",
    category: "business",
    offer: "Free trial, then ₹499/month for the team",
    shot: "/og/crm-software.jpg",
  },
  {
    key: "crm-real-estate",
    label: "LeadFlow for Real Estate",
    url: "/real-estate-crm",
    description: "For builders, brokers and channel partners: enquiries, live unit inventory and holds, site visits, project pages and partner logins.",
    cta: "Try it free",
    icon: "Building2",
    category: "business",
    offer: "Free trial, then ₹499/month for the team",
    shot: "/og/real-estate-crm.jpg",
  },
  {
    key: "planner-pro",
    label: "Planner Pro",
    url: "/planner-pro",
    description: "For wedding planners: every wedding in one login, what's late and due across all of them, a team login, and your own logo on each couple's planner.",
    cta: "Start free trial",
    icon: "CalendarHeart",
    category: "business",
    offer: "Free trial, no card needed",
    shot: "/planner/lp/pro-og.jpg",
  },
  {
    key: "hostbook",
    label: "HostBook",
    url: "/hostbook",
    description: "Guest register with check-in from ID photos, Airbnb and Booking.com calendars synced both ways, cleaning, profit for every listing and your own booking website.",
    cta: "Start free",
    icon: "BookOpen",
    category: "hospitality",
    offer: "Free trial, no card needed",
    shot: "/og/hostbook.jpg",
  },
  {
    key: "stays",
    label: "Pandora Stays",
    url: "/stays",
    description: "Holiday homes and family stays around Chandigarh, Zirakpur and Panchkula, booked directly with the host.",
    cta: "Find a stay",
    icon: "House",
    category: "hospitality",
    offer: "Book direct with the host",
    shot: "/og/stays.jpg",
  },
];

/** Free calculators and makers: no sign-in, found on Google, each leads to the app in its category. */
export type FreeTool = {
  key: "wedding-budget" | "wedding-split" | "shagun" | "wedding-checklist" | "wedding-catering" | "wedding-bar" | "wedding-savings" | "wedding-hashtag" | "wedding-message" | "biodata" | "airbnb-profit";
  label: string;
  url: string;
  description: string;
  cta: string;
  icon: string;
  category: CategoryKey;
};

export const FREE_TOOLS: readonly FreeTool[] = [
  {
    key: "wedding-budget",
    label: "Wedding Budget Calculator",
    url: "/wedding-budget-calculator",
    description: "Pick your city, guest count and functions, and see what an Indian wedding costs, split into venue, food, decor, outfits and more.",
    cta: "Work out my budget",
    icon: "Calculator",
    category: "weddings",
  },
  {
    key: "wedding-split",
    label: "Wedding Cost Splitter",
    url: "/wedding-cost-splitter",
    description: "List the wedding costs, choose who pays for each (or split them by ratio or guest count), and see who owes whom between the two families.",
    cta: "Split our costs",
    icon: "Scale",
    category: "weddings",
  },
  {
    key: "shagun",
    label: "Shagun Calculator",
    url: "/shagun-calculator",
    description: "How much shagun to give: pick how close you are, who is going and how grand the wedding is, and get an amount that ends in a lucky 1.",
    cta: "Find my shagun",
    icon: "HandCoins",
    category: "weddings",
  },
  {
    key: "wedding-checklist",
    label: "Wedding Checklist & Countdown",
    url: "/wedding-checklist",
    description: "Put in the wedding date and get a countdown and a month-by-month checklist: what to book now, what is late, and what comes next.",
    cta: "Make my checklist",
    icon: "ListChecks",
    category: "weddings",
  },
  {
    key: "wedding-catering",
    label: "Wedding Catering Calculator",
    url: "/wedding-catering-calculator",
    description: "How many plates to book and how much food to order: rice, dal, paneer, rotis, sweets, drinks and water, worked out from your guest list.",
    cta: "Count my plates",
    icon: "UtensilsCrossed",
    category: "weddings",
  },
  {
    key: "wedding-bar",
    label: "Wedding Bar Calculator",
    url: "/wedding-bar-calculator",
    description: "Bottles of whisky, vodka, beer and wine, plus mixers, soft drinks and ice for the sangeet or reception, with the cost.",
    cta: "Plan the bar",
    icon: "Wine",
    category: "weddings",
  },
  {
    key: "wedding-savings",
    label: "Wedding Savings Planner",
    url: "/wedding-savings-calculator",
    description: "How much to save each month to pay for the wedding, what a loan would cost instead, and a fair split between the two of you.",
    cta: "Plan my savings",
    icon: "PiggyBank",
    category: "weddings",
  },
  {
    key: "wedding-hashtag",
    label: "Wedding Hashtag Generator",
    url: "/wedding-hashtag-generator",
    description: "Type your two names and get wedding hashtags in seconds: classic, blended names, desi, fun and with your surname. Copy one or save your favourites.",
    cta: "Find our hashtag",
    icon: "Hash",
    category: "weddings",
  },
  {
    key: "wedding-message",
    label: "WhatsApp Invitation Message Writer",
    url: "/wedding-invitation-message",
    description: "Ready WhatsApp invitation messages in English, Hindi and Hinglish, for the wedding, sangeet, roka, griha pravesh and more. Fill in the details, copy and send.",
    cta: "Write my message",
    icon: "MessageCircle",
    category: "weddings",
  },
  {
    key: "biodata",
    label: "Marriage Biodata Maker",
    url: "/marriage-biodata-maker",
    description: "Make a marriage biodata in English or Hindi with your photo, and download it as a PDF or a picture for WhatsApp. Free, and nothing leaves your phone.",
    cta: "Make my biodata",
    icon: "IdCard",
    category: "weddings",
  },
  {
    key: "airbnb-profit",
    label: "Airbnb Profit Calculator",
    url: "/airbnb-profit-calculator",
    description: "Nightly rate, occupancy, platform fees, cleaning, bills and GST in, monthly and yearly profit out, plus the break-even occupancy.",
    cta: "Work out my profit",
    icon: "Calculator",
    category: "hospitality",
  },
];

/** Shop products (templates) whose category is known by their address, for products saved before the Category field existed. */
export const SHOP_CATEGORIES: Readonly<Record<string, CategoryKey>> = {
  wedding_planner_sheet: "weddings",
  workout_challenge: "self-improvement",
  workout_challange: "self-improvement", // the old slug, until the 2026-12-workout-slug release has run
};

/** A shop product's category: the one picked in the admin, else known by its address, else guessed from its name. */
export function productCategory(p: { slug?: string | null; name?: string | null; category?: string | null }): CategoryKey {
  if (p.category && categoryByKey(p.category)) return p.category as CategoryKey;
  if (p.slug && SHOP_CATEGORIES[p.slug]) return SHOP_CATEGORIES[p.slug];
  const t = `${p.name ?? ""} ${p.slug ?? ""}`;
  if (/workout|fitness|gym|habit|diet|study|journal|reading|self/i.test(t)) return "self-improvement";
  if (/crm|lead|sales|business|invoice|inventory|gst|real.?estate/i.test(t)) return "business";
  if (/airbnb|host|stay|hotel|homestay|guest.?house|rental/i.test(t)) return "hospitality";
  return "weddings";
}

/**
 * Old or mistyped addresses → where they live now (permanent redirects; the query string, e.g. ?ref=CODE, is kept).
 * Only list a source that is not a live page: a redirect wins over a page with the same address.
 */
export const LEGACY_REDIRECTS: readonly { source: string; destination: string }[] = [
  // The two spreadsheet sales pages have readable addresses (see PRODUCT_PATHS); every older address goes straight there.
  { source: "/wedding_planner", destination: "/wedding-planner-spreadsheet" },
  { source: "/wedding_planner_sheet", destination: "/wedding-planner-spreadsheet" },
  { source: "/workout_challenge", destination: "/workout-challenge-tracker" },
  { source: "/workout_challange", destination: "/workout-challenge-tracker" },
  // The CRM sales page has a clean address.
  { source: "/crm-software.html", destination: "/crm-software" },
  { source: "/real-estate-crm.html", destination: "/real-estate-crm" },
];

/** Product slugs that moved: old checkout links (?product=wedding_planner) still find the product. */
// workout_challange (typo) was renamed by the 2026-12-workout-slug release; each spelling finds the other, so links
// work before and after it runs.
export const PRODUCT_SLUG_ALIASES: Readonly<Record<string, string>> = { wedding_planner: "wedding_planner_sheet", workout_challange: "workout_challenge", workout_challenge: "workout_challange" };

/**
 * Products shown at a readable address instead of their admin slug. The slug itself stays as it is, so orders,
 * promo codes, affiliate links (?ref=CODE is kept by the redirect) and checkout (?product=<slug>) are untouched.
 */
export const PRODUCT_PATHS: Readonly<Record<string, string>> = {
  wedding_planner_sheet: "/wedding-planner-spreadsheet",
  workout_challenge: "/workout-challenge-tracker",
  workout_challange: "/workout-challenge-tracker",
};

/** A slug and its other spelling, if it has one (for lookups that must work before and after a rename). */
export const slugAndAliases = (slug: string): string[] => (PRODUCT_SLUG_ALIASES[slug] ? [slug, PRODUCT_SLUG_ALIASES[slug]] : [slug]);

/**
 * The product id the Meta Pixel has always received. Renamed slugs keep their old id, so custom conversions
 * ("content_ids contains …") and ad history don't split.
 */
export const PIXEL_PRODUCT_IDS: Readonly<Record<string, string>> = { workout_challenge: "workout_challange" };
export const pixelProductId = (slug: string): string => PIXEL_PRODUCT_IDS[slug] ?? slug;

/** The public address of a product's sales page. */
export const productPath = (slug: string): string => PRODUCT_PATHS[slug] ?? `/${slug}`;

/** The admin slug behind an address segment ("wedding-planner-spreadsheet" → "wedding_planner_sheet"); other segments are returned as they are. */
export const productSlugForPath = (segment: string): string =>
  Object.entries(PRODUCT_PATHS).find(([, path]) => path === `/${segment}`)?.[0] ?? segment;

/**
 * Paths search engines should skip: dashboards, APIs, checkout, private share links and the CRM app.
 * Guest invites (/i/…) are not listed: they carry a noindex tag, and WhatsApp/Facebook link previews obey robots.txt.
 */
export const ROBOTS_DISALLOW: readonly string[] = [
  "/admin",
  "/api/",
  "/stays/admin",
  "/stays/host",
  "/stay/s/",
  "/checkout",
  "/success",
  "/CRM",
  // The CRM also opens at lowercase /crm (rewrites ignore case; robots rules don't). "$" = exactly this path,
  // so the /crm-software sales page stays crawlable.
  "/crm$",
  "/crm/",
  "/planner/share/",
  "/pdf-invites/create",
  "/pdf-invites/edit/",
  "/pdf/",
  "/rsvp/",
];

/** Landing pages that are not in the admin, for the sitemap. */
export const SITEMAP_LANDING_PAGES: readonly { url: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
  // The category pages.
  { url: "/weddings", priority: 0.8, changeFrequency: "weekly" },
  { url: "/self-improvement", priority: 0.7, changeFrequency: "weekly" },
  { url: "/business", priority: 0.7, changeFrequency: "weekly" },
  { url: "/hospitality", priority: 0.7, changeFrequency: "weekly" },
  { url: "/planner", priority: 0.9, changeFrequency: "weekly" },
  { url: "/planner-pro", priority: 0.8, changeFrequency: "monthly" },
  { url: "/shaadi", priority: 0.8, changeFrequency: "monthly" },
  { url: "/pdf-invites", priority: 0.8, changeFrequency: "monthly" },
  { url: "/function-invites", priority: 0.8, changeFrequency: "monthly" },
  { url: "/photos", priority: 0.8, changeFrequency: "monthly" },
  { url: "/workout", priority: 0.8, changeFrequency: "weekly" },
  { url: "/crm-software", priority: 0.7, changeFrequency: "monthly" },
  { url: "/real-estate-crm", priority: 0.7, changeFrequency: "monthly" },
  { url: "/hostbook", priority: 0.8, changeFrequency: "monthly" },
  { url: "/shaadi-pack", priority: 0.8, changeFrequency: "monthly" },
  { url: "/wedding-tools", priority: 0.8, changeFrequency: "monthly" },
  { url: "/wedding-budget-calculator", priority: 0.8, changeFrequency: "monthly" },
  { url: "/wedding-cost-splitter", priority: 0.7, changeFrequency: "monthly" },
  { url: "/shagun-calculator", priority: 0.8, changeFrequency: "monthly" },
  { url: "/wedding-checklist", priority: 0.8, changeFrequency: "monthly" },
  { url: "/wedding-catering-calculator", priority: 0.7, changeFrequency: "monthly" },
  { url: "/wedding-bar-calculator", priority: 0.7, changeFrequency: "monthly" },
  { url: "/wedding-savings-calculator", priority: 0.7, changeFrequency: "monthly" },
  { url: "/wedding-hashtag-generator", priority: 0.7, changeFrequency: "monthly" },
  { url: "/wedding-invitation-message", priority: 0.8, changeFrequency: "monthly" },
  { url: "/marriage-biodata-maker", priority: 0.8, changeFrequency: "monthly" },
  { url: "/airbnb-profit-calculator", priority: 0.8, changeFrequency: "monthly" },
];

/**
 * Pages that are not part of the Next.js app (static HTML or a route handler): /planner, /shaadi, /photos, /workout, the CRM, guest invites.
 * Links to them must be plain <a> tags: Next's <Link> would prefetch them as app pages, and that request never finishes.
 */
export function isStandalonePage(href: string): boolean {
  return /^\/(planner|shaadi|photos|p|workout|crm-software|real-estate-crm|crm|i|property|unit|catalogue|pdf|rsvp|pdf-invites\/(create|edit))(\/|\?|#|\.|$)/i.test(href);
}

/** Apps in the same category, for "You might also like" on a product's sales page (other categories are one tap away in the menu). */
export function relatedLandingPages(category: CategoryKey): LandingPage[] {
  return LANDING_PAGES.filter((p) => p.category === category);
}

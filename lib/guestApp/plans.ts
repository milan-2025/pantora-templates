/**
 * Guest app plans (the wedding app guests open from WhatsApp, /w/<link>/<family>).
 * Admin → Guest app plans & prices can change names, prices and what each plan unlocks; these are the defaults.
 * Prices are suggestions from the Dec 2026 market report and stay off sale until salesOn is ticked.
 */
export const GUEST_APP_FEATURES = ["schedule", "rsvp", "news", "letter", "chat", "stay", "camera", "gallery", "games"] as const;
export type GuestAppFeature = (typeof GUEST_APP_FEATURES)[number];
export type GuestAppPlanId = "free" | "classic" | "royal" | "custom";

export type GuestAppPlan = {
  planId: GuestAppPlanId;
  name: string;
  price: number;
  tagline?: string;
  badge?: string;
  /** Families (personal links) included; 0 = no limit. */
  families: number;
  /** Ask us (custom work): no online payment. */
  contactOnly?: boolean;
  unlocks: GuestAppFeature[];
  features: { text: string }[];
};

export type GuestAppPlanConfig = {
  salesOn: boolean;
  banner?: string;
  validityMonths: number;
  plans: GuestAppPlan[];
  /** Line shown at the top of every guest screen while the app is being tested ("" = no notice). */
  devNotice: string;
};

export const DEFAULT_DEV_NOTICE = "Under development: this wedding app is being tested.";

/** Always on, whatever the plan. */
export const BASE_FEATURES: GuestAppFeature[] = ["schedule", "rsvp", "news"];

export const DEFAULT_GUEST_APP_PLANS: GuestAppPlan[] = [
  {
    planId: "free",
    name: "Free",
    price: 0,
    tagline: "Try it with close family",
    families: 10,
    unlocks: [...BASE_FEATURES],
    features: [{ text: "Up to 10 families" }, { text: "Each family's own schedule, venues and directions" }, { text: "RSVP and add to calendar" }, { text: "Announcements from the couple" }],
  },
  {
    planId: "classic",
    name: "Classic",
    price: 2999,
    tagline: "For most weddings",
    families: 120,
    unlocks: [...BASE_FEATURES, "letter", "chat", "stay"],
    features: [{ text: "Up to 120 families" }, { text: "A personal letter to each family" }, { text: "Guest chat: everyone, bride's side, groom's side" }, { text: "Each family's hotel, room and pickup" }, { text: "Guests send their photo IDs for the hotel" }],
  },
  {
    planId: "royal",
    name: "Royal",
    price: 5999,
    tagline: "The full wedding experience",
    badge: "Most loved",
    families: 300,
    unlocks: [...GUEST_APP_FEATURES],
    features: [{ text: "Up to 300 families" }, { text: "Everything in Classic" }, { text: "Disposable camera: 10 shots per guest per function" }, { text: "Shared guest gallery" }, { text: "Wedding bingo with a leaderboard" }],
  },
  {
    planId: "custom",
    name: "Custom",
    price: 9999,
    tagline: "We set it up for you",
    families: 0,
    contactOnly: true,
    unlocks: [...GUEST_APP_FEATURES],
    features: [{ text: "Any number of families" }, { text: "Everything in Royal" }, { text: "We fill in the app and set it up with you" }],
  },
];

export const DEFAULT_GUEST_APP_CONFIG: GuestAppPlanConfig = { salesOn: false, validityMonths: 12, plans: DEFAULT_GUEST_APP_PLANS, devNotice: DEFAULT_DEV_NOTICE };

/** Plans from the admin global, falling back to the defaults for anything missing or broken. */
export function cleanGuestAppConfig(raw: unknown): GuestAppPlanConfig {
  const r = (raw ?? {}) as Partial<GuestAppPlanConfig> & { plans?: unknown; devOn?: unknown; devText?: unknown };
  const given = Array.isArray(r.plans) ? (r.plans as Partial<GuestAppPlan>[]) : [];
  const plans = DEFAULT_GUEST_APP_PLANS.map((def) => {
    const p = given.find((x) => x?.planId === def.planId);
    if (!p) return def;
    const unlocks = Array.isArray(p.unlocks) ? (p.unlocks.filter((u) => (GUEST_APP_FEATURES as readonly string[]).includes(u)) as GuestAppFeature[]) : def.unlocks;
    return {
      planId: def.planId,
      name: String(p.name || def.name),
      price: Number.isFinite(Number(p.price)) && Number(p.price) >= 0 ? Math.round(Number(p.price)) : def.price,
      tagline: p.tagline ?? def.tagline,
      badge: p.badge ?? def.badge,
      families: Number.isFinite(Number(p.families)) && Number(p.families) >= 0 ? Math.round(Number(p.families)) : def.families,
      contactOnly: p.contactOnly ?? def.contactOnly,
      unlocks: [...new Set([...BASE_FEATURES, ...unlocks])],
      features: Array.isArray(p.features) && p.features.length ? p.features.filter((f) => f && f.text).map((f) => ({ text: String(f.text) })) : def.features,
    };
  });
  const months = Number(r.validityMonths);
  // The "under development" notice is on unless the admin unticks it (missing = on, so a fresh site shows it).
  const devOn = r.devOn === undefined || r.devOn === null ? true : Boolean(r.devOn);
  const devNotice = devOn ? String(r.devText ?? "").trim().slice(0, 160) || DEFAULT_DEV_NOTICE : "";
  return { salesOn: Boolean(r.salesOn), banner: r.banner ? String(r.banner) : undefined, validityMonths: months >= 1 && months <= 60 ? Math.round(months) : 12, plans, devNotice };
}

export const guestAppPlanOf = (cfg: GuestAppPlanConfig, id?: string | null) => cfg.plans.find((p) => p.planId === id) ?? cfg.plans[0];

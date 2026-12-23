import type { GlobalConfig } from "payload";
import { authenticated } from "@/lib/cms/access";

/**
 * Settings for the landing page people see at /planner before they sign in (the page ads point to).
 * Read through /api/planner/landing, which only ever returns testimonials ticked "Show on page".
 */
export const PlannerLanding: GlobalConfig = {
  slug: "planner-landing",
  label: "Planner landing page & promo codes",
  admin: {
    group: "Wedding planner",
    description:
      "The page at pandoratemplates.com/planner that visitors and ad clicks see before signing in. Prices come from Planner plans. Changes show within a minute.",
  },
  // Read via the API route (which filters hidden testimonials), so no public read here.
  access: { read: authenticated, update: authenticated },
  fields: [
    {
      // No longer used: every page, the planner included, uses the one Pixel in Settings → Site settings → Tracking.
      // Kept (hidden) so any value saved here stays in the database.
      name: "metaPixelId",
      type: "text",
      admin: { hidden: true },
    },
    {
      type: "collapsible",
      label: "WhatsApp button",
      admin: { initCollapsed: false },
      fields: [
        {
          type: "row",
          fields: [
            { name: "whatsappNumber", type: "text", label: "WhatsApp number", admin: { width: "40%", placeholder: "e.g. 919876543210", description: "With country code, digits only. Leave empty to use the WhatsApp number in Site settings." } },
            { name: "whatsappMessage", type: "text", label: "Pre-filled message", defaultValue: "Hi! I have a question about the Pandora wedding planner.", admin: { width: "60%" } },
          ],
        },
      ],
    },
    {
      type: "collapsible",
      label: "Promo codes (planner only)",
      admin: { initCollapsed: false },
      fields: [
        {
          name: "offerText",
          type: "text",
          label: "Offer line on the landing page (optional)",
          admin: { placeholder: "e.g. Launch offer: ₹500 off the Family plan with code SHAADI500", description: "Shown above the prices. Leave empty to hide." },
        },
        {
          name: "promoCodes",
          type: "array",
          labels: { singular: "Promo code", plural: "Promo codes" },
          admin: { description: "Fixed ₹ discounts that work only on planner upgrades (not the shop or invites). Customers type the code when they upgrade. Shop/affiliate codes still work too." },
          fields: [
            {
              type: "row",
              fields: [
                { name: "code", type: "text", required: true, admin: { width: "25%", placeholder: "SHAADI500" }, hooks: { beforeValidate: [({ value }) => (typeof value === "string" ? value.trim().toUpperCase() : value)] } },
                { name: "amountOff", type: "number", required: true, min: 1, label: "₹ off", admin: { width: "15%" } },
                { name: "validUntil", type: "date", label: "Valid until (optional)", admin: { width: "25%" } },
                { name: "active", type: "checkbox", defaultValue: true, admin: { width: "15%" } },
              ],
            },
            { name: "note", type: "text", admin: { placeholder: "Who it's for, e.g. Excel planner buyers" } },
          ],
        },
      ],
    },
    {
      name: "testimonials",
      type: "array",
      labels: { singular: "Testimonial", plural: "Testimonials" },
      admin: {
        description:
          "Only rows ticked “Show on page” appear, and the section is hidden while none are ticked. The rows filled in for you are samples showing the format: replace them with real customer words (with their permission) before ticking.",
      },
      fields: [
        {
          type: "row",
          fields: [
            { name: "name", type: "text", required: true, admin: { width: "30%", placeholder: "Riya S." } },
            { name: "detail", type: "text", label: "Who / where", admin: { width: "40%", placeholder: "Bride · Jaipur · Feb 2027" } },
            { name: "show", type: "checkbox", label: "Show on page", defaultValue: false, admin: { width: "30%" } },
          ],
        },
        { name: "quote", type: "textarea", required: true, admin: { description: "Keep it to 1–3 sentences." } },
      ],
    },
    {
      type: "collapsible",
      label: "Planner + Invite bundle and cross-sell emails",
      admin: { initCollapsed: false },
      fields: [
        {
          type: "row",
          fields: [
            { name: "bundleOn", type: "checkbox", label: "Offer the bundle", defaultValue: true, admin: { width: "30%", description: "Shown in the planner's upgrade window and invite card." } },
            { name: "bundlePrice", type: "number", label: "Bundle price (₹)", defaultValue: 2499, min: 1, admin: { width: "35%", description: "Planner Family plan + Wedding invite Premium (website and PDF). Planner promo codes work on it too." } },
          ],
        },
        {
          type: "row",
          fields: [
            { name: "packOn", type: "checkbox", label: "Offer the Shaadi pack", defaultValue: true, admin: { width: "30%", description: "Planner + Invite + Photo gallery in one payment. Shown on /shaadi-pack, the planner page and its upgrade window." } },
            { name: "packPrice", type: "number", label: "Shaadi pack price (₹)", defaultValue: 4499, min: 1, admin: { width: "35%", description: "Planner Family plan + Invite Premium (website and PDF) + the photo plan below. Coupon codes can target \"Shaadi pack\"." } },
            {
              name: "packPhotoPlan",
              type: "select",
              label: "Photo gallery plan in the pack",
              defaultValue: "premium",
              options: [
                { label: "Basic", value: "basic" },
                { label: "Premium", value: "premium" },
                { label: "Royal", value: "royal" },
              ],
              admin: { width: "35%" },
            },
          ],
        },
        {
          name: "crossSellOn",
          type: "checkbox",
          label: "Send the cross-sell email",
          defaultValue: true,
          admin: { description: "Two days after someone buys a planner plan (and has no invite) or an invite (and has no planner), email them about the other one. Sent once, by the daily reminders job (/api/shaadi/cron/reminders)." },
        },
      ],
    },
    { name: "seededAt", type: "date", admin: { hidden: true } },
    // Phone notification keys for the planner, made once on first use (lib/planner/notifyServer.ts).
    { name: "vapidPublic", type: "text", admin: { hidden: true } },
    { name: "vapidPrivate", type: "text", admin: { hidden: true } },
  ],
};

/** Format examples added (hidden) the first time the page loads. They never show until replaced and ticked. */
export const SAMPLE_TESTIMONIALS = [
  { name: "Sample – replace me", detail: "Bride · city · wedding month", show: false, quote: "One or two lines in the customer's own words about what the planner made easier, e.g. guest list, budget or coordinating with family." },
  { name: "Sample – replace me", detail: "Mother of the groom · city", show: false, quote: "A parent's view works well here: how sharing the planner with the family helped." },
  { name: "Sample – replace me", detail: "Groom · city", show: false, quote: "A line about vendors, payments or the day-of run sheet." },
];

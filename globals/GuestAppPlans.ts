import type { GlobalConfig } from "payload";
import { anyone, authenticated } from "@/lib/cms/access";
import { DEFAULT_GUEST_APP_PLANS, GUEST_APP_FEATURES } from "@/lib/guestApp/plans";

/** Prices and "what's included" for the wedding guest app (/w/<link>). Couples see these on the planner's Guest App page. */
export const GuestAppPlans: GlobalConfig = {
  slug: "guest-app-plans",
  label: "Guest app plans & prices",
  admin: {
    group: "Wedding invites",
    description:
      "The guest app is the wedding app each family opens from WhatsApp (schedule, camera, chat, games…). Edit plan names, prices (₹) and what each plan unlocks. Couples can only pay online once 'Selling is on' is ticked.",
  },
  access: { read: anyone, update: authenticated },
  fields: [
    {
      name: "devOn",
      type: "checkbox",
      defaultValue: true,
      label: "Show “Under development” on guest screens",
      admin: { description: "While you're testing, every guest app screen shows a notice at the top. Untick it when the guest app is ready for real weddings." },
    },
    { name: "devText", type: "text", maxLength: 160, label: "Notice text", admin: { description: "Leave empty for “Under development: this wedding app is being tested.”", condition: (data) => data?.devOn !== false } },
    { name: "salesOn", type: "checkbox", defaultValue: false, label: "Selling is on", admin: { description: "Off: couples see the plans and are asked to contact you. On: they can pay online from the planner." } },
    { name: "banner", type: "text", admin: { description: "Optional line above the plans, e.g. “Launch offer: 20% off with code SHAADI20”." } },
    { name: "validityMonths", type: "number", defaultValue: 12, min: 1, max: 60, admin: { description: "How many months a paid guest app stays on the paid plan." } },
    {
      name: "plans",
      type: "array",
      minRows: 4,
      maxRows: 4,
      labels: { singular: "Plan", plural: "Plans" },
      defaultValue: DEFAULT_GUEST_APP_PLANS,
      fields: [
        {
          name: "planId",
          type: "select",
          required: true,
          label: "Plan",
          options: [
            { label: "Free", value: "free" },
            { label: "Classic", value: "classic" },
            { label: "Royal", value: "royal" },
            { label: "Custom", value: "custom" },
          ],
        },
        { name: "name", type: "text", required: true, label: "Name shown to couples" },
        { name: "price", type: "number", required: true, min: 0, label: "Price (₹)" },
        { name: "tagline", type: "text" },
        { name: "badge", type: "text", label: "Badge (optional)" },
        { name: "families", type: "number", min: 0, defaultValue: 0, label: "Families included (0 = no limit)" },
        { name: "contactOnly", type: "checkbox", label: "Ask us (no online payment)" },
        {
          name: "unlocks",
          type: "select",
          hasMany: true,
          label: "Unlocks",
          options: GUEST_APP_FEATURES.map((f) => ({ label: f, value: f })),
          admin: { description: "schedule, rsvp and news are always on." },
        },
        { name: "features", type: "array", label: "What's included (one line each)", fields: [{ name: "text", type: "text", required: true }] },
      ],
    },
  ],
};

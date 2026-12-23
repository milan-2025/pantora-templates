import type { GlobalConfig } from "payload";
import { anyone, authenticated } from "@/lib/cms/access";
import { DEFAULT_BOOK_PRICE } from "@/lib/photos/book";
import { DEFAULT_PHOTO_PLANS, DEFAULT_RENEWAL_PRICE } from "@/lib/photos/planDefaults";

/** Prices, limits and "what's included" for wedding photo galleries (/photos). */
export const PhotoPlans: GlobalConfig = {
  slug: "photo-plans",
  label: "Photo gallery plans & prices",
  admin: {
    group: "Wedding photos",
    description:
      "Names, prices (₹), limits and bullet points of the gallery plans. Leave the 'Plan' dropdown as it is: it decides which features each plan unlocks. Changes apply to new payments.",
  },
  access: { read: anyone, update: authenticated },
  hooks: {
    // Plans saved before a feature switch existed get that switch's starting value, so the admin sees the truth.
    afterRead: [
      ({ doc }) => {
        for (const row of (doc?.plans ?? []) as { planId?: string; faces?: boolean | null; book?: boolean | null; renewalPrice?: number | null }[]) {
          const d = DEFAULT_PHOTO_PLANS.find((x) => x.planId === row.planId);
          if (typeof row.faces !== "boolean") row.faces = d?.faces ?? false;
          if (typeof row.book !== "boolean") row.book = d?.book ?? false;
          if (!("renewalPrice" in row) && d?.renewalPrice) row.renewalPrice = d.renewalPrice;
        }
        return doc;
      },
    ],
  },
  fields: [
    { name: "bookPrice", type: "number", min: 1, defaultValue: DEFAULT_BOOK_PRICE, label: "Photo book price (₹, one time)", admin: { description: "For plans that don't include the photo book. Couples arrange the book free and pay to download the print-ready PDF." } },
    { name: "banner", type: "text", admin: { description: "Optional line above the plans, e.g. “Wedding season offer: 20% off with code PHOTOS20”." } },
    {
      type: "row",
      fields: [
        { name: "renewalPrice", type: "number", min: 1, defaultValue: DEFAULT_RENEWAL_PRICE, label: "Renewal price (₹ per extra year)", admin: { width: "50%", description: "What a couple pays to keep a paid gallery online one more year, unless the plan below has its own renewal price." } },
        { name: "reminderDays", type: "number", min: 1, max: 60, defaultValue: 14, label: "Remind couples this many days before it expires", admin: { width: "50%" } },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "freeGraceDays",
          type: "number",
          min: 1,
          max: 90,
          defaultValue: 14,
          label: "Free galleries: keep photos this many days after they go offline",
          admin: { width: "50%", description: "Then they are deleted for good. The couple sees a red warning with the date, and gets emails." },
        },
        {
          name: "paidGraceDays",
          type: "number",
          min: 1,
          max: 180,
          defaultValue: 31,
          label: "Paid galleries: keep photos this many days after they go offline",
          admin: { width: "50%", description: "Renewing any time before then keeps every photo." },
        },
      ],
    },
    {
      name: "plans",
      type: "array",
      minRows: 4,
      maxRows: 4,
      labels: { singular: "Plan", plural: "Plans" },
      defaultValue: DEFAULT_PHOTO_PLANS,
      admin: { initCollapsed: true },
      fields: [
        {
          type: "row",
          fields: [
            {
              name: "planId",
              type: "select",
              required: true,
              label: "Plan",
              options: [
                { label: "Free", value: "free" },
                { label: "Basic", value: "basic" },
                { label: "Premium", value: "premium" },
                { label: "Royal", value: "royal" },
              ],
              admin: { width: "34%" },
            },
            { name: "name", type: "text", required: true, label: "Name shown to customers", admin: { width: "33%" } },
            { name: "price", type: "number", min: 0, label: "Price (₹)", admin: { width: "33%", description: "Ignored for Free." } },
          ],
        },
        {
          type: "row",
          fields: [
            { name: "maxPhotos", type: "number", min: 1, label: "Max photos", admin: { width: "25%" } },
            { name: "videoGb", type: "number", min: 0, label: "Video (GB, 0 = none)", admin: { width: "25%" } },
            { name: "months", type: "number", min: 0, label: "Online for (months)", admin: { width: "25%", description: "Paid plans" } },
            { name: "freeDays", type: "number", min: 1, label: "Free: online for (days)", admin: { width: "25%" } },
          ],
        },
        {
          name: "renewalPrice",
          type: "number",
          min: 1,
          label: "This plan's renewal price (₹ per extra year)",
          admin: { description: "Empty = the general renewal price above. Ignored for Free.", condition: (_, row) => row?.planId !== "free" },
        },
        {
          type: "row",
          fields: [
            { name: "guestUploads", type: "checkbox", label: "Guests can add photos", admin: { width: "25%" } },
            { name: "originals", type: "checkbox", label: "Full-size originals", admin: { width: "25%" } },
            { name: "faces", type: "checkbox", label: "Face sorting (People + selfie search)", admin: { width: "25%" } },
            { name: "book", type: "checkbox", label: "Photo book included", admin: { width: "25%" } },
          ],
        },
        { name: "tagline", type: "text", label: "Short line under the name" },
        { name: "badge", type: "text", label: "Badge (optional)" },
        { name: "features", type: "array", label: "What's included (one line each)", fields: [{ name: "text", type: "text", required: true }] },
      ],
    },
  ],
};

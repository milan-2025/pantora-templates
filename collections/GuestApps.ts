import type { CollectionConfig } from "payload";
import { authenticated, nobody } from "@/lib/cms/access";
import { keepOwnLimits, ownLimitField } from "@/lib/cms/ownLimitField";

/**
 * A wedding's guest app (/w/<invite link>/<family>): the plan, the couple's settings and payment.
 * Made from the wedding planner's Guest App page; one per invite.
 */
export const GuestApps: CollectionConfig = {
  slug: "guest-apps",
  labels: { singular: "Guest app", plural: "Guest apps" },
  admin: {
    group: "Wedding invites",
    useAsTitle: "slug",
    defaultColumns: ["slug", "plan", "paymentStatus", "expiresAt", "updatedAt"],
    description: "The wedding app each family opens from WhatsApp. To give a couple a plan by hand, set Plan and (optionally) Paid until.",
  },
  defaultSort: "-updatedAt",
  access: { read: authenticated, create: nobody, update: authenticated, delete: authenticated },
  hooks: { beforeChange: [keepOwnLimits("ownFamilies")] },
  fields: [
    { name: "slug", type: "text", required: true, index: true, admin: { description: "The invite's link (/i/<link>); the app is at /w/<link>.", readOnly: true } },
    { name: "invite", type: "relationship", relationTo: "invites", required: true, unique: true, index: true },
    { name: "planner", type: "relationship", relationTo: "planners", index: true },
    {
      type: "row",
      fields: [
        {
          name: "plan",
          type: "select",
          defaultValue: "free",
          options: [
            { label: "Free", value: "free" },
            { label: "Classic", value: "classic" },
            { label: "Royal", value: "royal" },
            { label: "Custom", value: "custom" },
          ],
          admin: { width: "34%" },
        },
        { name: "paymentStatus", type: "select", defaultValue: "unpaid", options: ["unpaid", "paid", "given"], admin: { width: "33%" } },
        { name: "expiresAt", type: "date", label: "Paid until", admin: { width: "33%", description: "After this the app falls back to Free. Empty = no end." } },
      ],
    },
    ownLimitField({ name: "ownFamilies", label: "Families for this wedding only", kind: "guestapp", width: "50%", lower: "Nobody is deleted, but links of families after this number stop opening." }),
    { name: "settings", type: "json", admin: { description: "The couple's settings (letter, camera shots, bingo, which parts are on)." } },
    { name: "trialUsed", type: "checkbox", label: "Free trial used", admin: { description: "The couple has started their one free 48-hour Royal trial." } },
    {
      type: "collapsible",
      label: "Payment",
      admin: { initCollapsed: true },
      fields: [
        { name: "orderId", type: "text", index: true, admin: { readOnly: true } },
        { name: "orderPlan", type: "text", admin: { readOnly: true } },
        { name: "orderAmount", type: "number", admin: { readOnly: true } },
        { name: "checkoutAt", type: "date", label: "Payment started", admin: { readOnly: true, description: "When they last opened the payment window. Used by Follow-ups." } },
        { name: "orderPaid", type: "checkbox", admin: { readOnly: true } },
        { name: "paymentId", type: "text", admin: { readOnly: true } },
        { name: "paidAt", type: "date", admin: { readOnly: true } },
        { name: "amount", type: "number", admin: { readOnly: true } },
      ],
    },
  ],
};

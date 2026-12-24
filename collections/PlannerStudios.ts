import type { CollectionConfig } from "payload";
import { authenticated } from "@/lib/cms/access";
import { keepOwnLimits, ownLimitField } from "@/lib/cms/ownLimitField";

/** A wedding planner's business (Planner Pro): their plan, team and branding. Their weddings are Customer planners with this studio. */
export const PlannerStudios: CollectionConfig = {
  slug: "planner-studios",
  labels: { singular: "Planner Pro business", plural: "Planner Pro businesses" },
  admin: {
    group: "Wedding planner", useAsTitle: "name", defaultColumns: ["name", "ownerEmail", "plan", "status", "expiresAt", "createdAt"], listSearchableFields: ["name", "ownerEmail", "orderId"],
    description: "Wedding planners running many weddings in one login. To extend or change a plan here, set the plan, status and date, then save: their open weddings follow the new date the next time they open their list.",
  },
  defaultSort: "-createdAt",
  access: { read: authenticated, create: authenticated, update: authenticated, delete: authenticated },
  hooks: {
    beforeChange: [({ data }) => {
      if (typeof data?.ownerEmail === "string") data.ownerEmail = data.ownerEmail.trim().toLowerCase();
      if (Array.isArray(data?.team)) data.team = data.team.map((t: { email?: string }) => ({ ...t, email: String(t.email ?? "").trim().toLowerCase() }));
      return data;
    }, keepOwnLimits("ownWeddings", "ownTeam")],
  },
  fields: [
    { type: "row", fields: [
      { name: "name", type: "text", required: true, label: "Business name", admin: { width: "50%" } },
      { name: "ownerEmail", type: "email", required: true, unique: true, index: true, label: "Owner email", admin: { width: "50%" } },
    ] },
    { type: "row", fields: [
      { name: "plan", type: "select", options: [{ label: "Solo", value: "solo" }, { label: "Studio", value: "studio" }, { label: "Agency", value: "agency" }], admin: { width: "34%", description: "Prices and limits: Planner Pro plans" } },
      { name: "status", type: "select", required: true, defaultValue: "trial", options: [{ label: "Free trial", value: "trial" }, { label: "Paid", value: "paid" }, { label: "Paused by us", value: "suspended" }], admin: { width: "33%" } },
      { name: "expiresAt", type: "date", label: "Valid until", admin: { width: "33%" } },
    ] },
    { type: "collapsible", label: "Limits for this business only", admin: { initCollapsed: false, description: "Give this business more, less or no limit, whatever its plan. It stays until you set it back to “Same as plan”. Lowering a limit never removes anyone or closes a wedding; they just can't add more." }, fields: [{ type: "row", fields: [
      ownLimitField({ name: "ownWeddings", label: "Open weddings", kind: "studio", width: "50%", lower: "They keep every open wedding but can't add more." }),
      ownLimitField({ name: "ownTeam", label: "Team members", kind: "studio", width: "50%", lower: "Everyone stays on the team, but they can't add more." }),
    ] }] },
    { name: "team", type: "array", label: "Team", fields: [{ name: "email", type: "email", required: true }] },
    { type: "row", fields: [
      { name: "phone", type: "text", admin: { width: "34%" } },
      { name: "website", type: "text", admin: { width: "33%" } },
      { name: "color", type: "text", label: "Brand colour", admin: { width: "33%" } },
    ] },
    { name: "logo", type: "textarea", admin: { hidden: true } },
    { name: "logoAt", type: "date", admin: { hidden: true } },
    { type: "collapsible", label: "Payment details", admin: { initCollapsed: true }, fields: [
      { name: "paidAt", type: "date", admin: { readOnly: true } },
      { name: "amount", type: "number", label: "Last amount (₹)", admin: { readOnly: true } },
      { name: "orderId", type: "text", index: true, admin: { readOnly: true } },
      { name: "orderPlan", type: "text", admin: { readOnly: true } },
      { name: "orderAmount", type: "number", admin: { readOnly: true } },
      { name: "orderPaid", type: "checkbox", admin: { readOnly: true } },
      { name: "checkoutAt", type: "date", label: "Payment started", admin: { readOnly: true, description: "When they last opened the payment window. Used by Follow-ups." } },
      { name: "paymentId", type: "text", admin: { readOnly: true } },
    ] },
    { name: "adminNote", type: "textarea", label: "Admin note", admin: { description: "Only you see this." } },
  ],
};

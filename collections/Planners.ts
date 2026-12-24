import type { CollectionConfig } from "payload";
import { authenticated } from "@/lib/cms/access";
import { keepOwnLimits, ownLimitField } from "@/lib/cms/ownLimitField";
import { ALL_LIMIT_KEYS, LIMITS, ownField } from "@/lib/planner/core";

type BeforeChange = NonNullable<NonNullable<CollectionConfig["hooks"]>["beforeChange"]>[number];

const relId = (v: unknown) => (v && typeof v === "object" ? String((v as { id?: unknown }).id ?? "") : v ? String(v) : "");

/**
 * Changing a customer's plan in /admin: if you didn't also type a new expiry date, the plan's
 * "valid for (days)" starts today. Moving someone from the trial to a paid plan marks them Paid.
 * Emails are always stored in lower case so sign-in matches.
 */
const adminPlanChange: BeforeChange = async ({ data, originalDoc, req, operation }) => {
  if (!data) return data;
  if (typeof data.ownerEmail === "string") data.ownerEmail = data.ownerEmail.trim().toLowerCase();
  if (Array.isArray(data.collaborators)) {
    data.collaborators = (data.collaborators as { email?: string; role?: string }[]).map((c) => ({ ...c, email: String(c.email ?? "").trim().toLowerCase() }));
  }
  const newPlan = relId(data.plan);
  const oldPlan = relId(originalDoc?.plan);
  if (!newPlan || newPlan === oldPlan) return data;
  const expiryTyped =
    operation === "create" ? Boolean(data.expiresAt) : data.expiresAt !== undefined && data.expiresAt !== (originalDoc?.expiresAt ?? null);
  const plan = await req.payload.findByID({ collection: "planner-plans", id: newPlan, depth: 0, overrideAccess: true }).catch(() => null);
  if (!plan) return data;
  if (!expiryTyped) data.expiresAt = new Date(Date.now() + (plan.durationDays ?? 365) * 864e5).toISOString();
  const status = data.status ?? originalDoc?.status;
  if (!plan.isTrial && (status === "trial" || !status)) data.status = "paid";
  if (data.status === "paid" && !data.paidAt && !originalDoc?.paidAt) data.paidAt = new Date().toISOString();
  return data;
};

/**
 * The admin form also sends back the parts of the planner the couple edits (its hidden data and counters), as they were
 * when the page was opened. Left in, saving a limit would undo whatever the family changed meanwhile.
 */
const APP_FIELDS = ["state", "rev", "names", "guestCount", "lastActivityAt"] as const;
export const keepCouplesEdits: BeforeChange = ({ data, req, operation }) => {
  if (operation === "update" && data && req.user) for (const f of APP_FIELDS) delete data[f];
  return data;
};

/** One wedding plan per row: the couple's data, plan, validity and collaborators. */
export const Planners: CollectionConfig = {
  slug: "planners",
  labels: { singular: "Customer planner", plural: "Customer planners" },
  admin: {
    group: "Wedding planner",
    useAsTitle: "names",
    defaultColumns: ["names", "ownerEmail", "plan", "status", "expiresAt", "guestCount", "lastActivityAt"],
    listSearchableFields: ["names", "ownerEmail", "orderId"],
    description:
      "Every customer's planner. To change a plan or extend validity: open it, pick the plan and/or type a new expiry date, and save. Changing the plan alone restarts its validity from today.",
  },
  defaultSort: "-createdAt",
  access: { read: authenticated, create: authenticated, update: authenticated, delete: authenticated },
  hooks: { beforeChange: [adminPlanChange, keepOwnLimits(...ALL_LIMIT_KEYS.map(ownField)), keepCouplesEdits] },
  fields: [
    {
      name: "supportLink",
      type: "ui",
      label: "Open",
      admin: { components: { Field: "@/components/admin/PlannerLinks#PlannerLinksField", Cell: "@/components/admin/PlannerLinks#PlannerLinksCell" } },
    },
    { name: "names", type: "text", admin: { readOnly: true, description: "From the couple's details in the planner." } },
    { name: "ownerEmail", type: "email", required: true, index: true, label: "Owner email", admin: { description: "Signs in with this email. Change it to transfer the planner." } },
    {
      type: "collapsible",
      label: "Plan & validity",
      admin: { initCollapsed: false },
      fields: [
        {
          type: "row",
          fields: [
            { name: "plan", type: "relationship", relationTo: "planner-plans", required: true, admin: { width: "34%" } },
            {
              name: "status",
              type: "select",
              defaultValue: "trial",
              index: true,
              options: [
                { label: "Free trial", value: "trial" },
                { label: "Paid", value: "paid" },
                { label: "Suspended (read-only)", value: "suspended" },
              ],
              admin: { width: "33%" },
            },
            { name: "expiresAt", type: "date", label: "Valid until", admin: { width: "33%", date: { pickerAppearance: "dayAndTime" }, description: "After this the planner turns read-only until they upgrade or renew." } },
          ],
        },
        {
          type: "row",
          fields: [
            { name: "paidAt", type: "date", admin: { width: "34%" } },
            { name: "amount", type: "number", label: "Amount received (₹)", admin: { width: "33%" } },
            { name: "promoCode", type: "text", admin: { width: "33%", readOnly: true } },
          ],
        },
        { name: "source", type: "text", label: "Came from", admin: { readOnly: true, description: "The ad or link that brought them (utm_source / campaign / content), when known." } },
        { name: "studio", type: "text", index: true, label: "Planner Pro business (id)", admin: { readOnly: true, description: "Set when a wedding planner runs this wedding in Planner Pro. It ends when their plan does." } },
        { name: "studioDone", type: "checkbox", defaultValue: false, label: "Marked done in Planner Pro", admin: { readOnly: true } },
        { name: "adminNote", type: "textarea", label: "Admin note", admin: { description: "Only you see this. E.g. “Paid ₹1,499 by UPI”." } },
        {
          name: "notifyEmail", type: "checkbox", defaultValue: false, label: "Also send notifications by email",
          admin: { description: "Off by default. When ticked, people on this planner also get their task and payment notifications (the ones they haven't muted in 🔔) by email. The app never mentions email notifications, so only you can switch this on." },
        },
      ],
    },
    {
      type: "collapsible",
      label: "Limits for this planner only",
      admin: {
        initCollapsed: false,
        description:
          "Give this customer more, less or no limit, whatever their plan. What you set stays when they renew or change plan, until you pick “Same as plan” again. One exception: if they pay for a plan that gives more than the extra you added, the plan's bigger limit applies. Lowering a limit never deletes or hides anything: they keep what they have and can edit it, but can't add more.",
      },
      fields: [
        { name: "ownLimitLinks", type: "ui", admin: { components: { Field: "@/components/admin/OwnLimit#OwnLimitLinks" } } },
        {
          type: "row",
          fields: ALL_LIMIT_KEYS.map((k) =>
            ownLimitField(
              k === "collaborators"
                ? { name: ownField(k), limit: k, label: "Collaborators (family members)", kind: "planner", lower: "Everyone keeps their access, but the owner can't add more." }
                : { name: ownField(k), limit: k, label: k === "guests" ? "Guests (people)" : LIMITS[k], kind: "planner", lower: "They keep what they have but can't add more." },
            ),
          ),
        },
      ],
    },
    {
      name: "collaborators",
      type: "array",
      labels: { singular: "Collaborator", plural: "Collaborators" },
      admin: { description: "Family members who can open this planner with their own email. Their plan, or “Limits for this planner only” above, decides how many the owner may add themselves; you can add more here." },
      fields: [
        {
          type: "row",
          fields: [
            { name: "email", type: "email", required: true },
            { name: "role", type: "select", defaultValue: "editor", options: [{ label: "Can edit", value: "editor" }, { label: "View only", value: "viewer" }] },
            { name: "addedAt", type: "date", admin: { readOnly: true } },
          ],
        },
        {
          type: "row",
          fields: [
            {
              name: "photos",
              type: "select",
              label: "Can edit the photo gallery",
              options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }],
              admin: { width: "50%", description: "The couple sets this in Sharing. Empty = yes for 'Can edit', no for 'View only'." },
            },
            {
              name: "invite",
              type: "select",
              label: "Can edit the wedding invite",
              options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }],
              admin: { width: "50%", description: "The couple sets this in Sharing. Empty = yes for 'Can edit', no for 'View only'." },
            },
            {
              name: "ids",
              type: "select",
              label: "Can see guest IDs",
              options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }],
              admin: { width: "50%", description: "The couple sets this in Sharing. Empty = no." },
            },
          ],
        },
        {
          name: "hide",
          type: "text",
          label: "Pages hidden from them",
          admin: { description: "The couple sets this in Sharing. Comma-separated: budget, vendors, payments, shagun. The server leaves those pages' data out for this person." },
        },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "guestCount", type: "number", admin: { readOnly: true } },
        { name: "lastActivityAt", type: "date", admin: { readOnly: true } },
        { name: "rev", type: "number", defaultValue: 0, label: "Saves", admin: { readOnly: true, description: "Increases with every save." } },
      ],
    },
    {
      type: "collapsible",
      label: "Payment details",
      admin: { initCollapsed: true },
      fields: [
        { name: "orderId", type: "text", index: true, admin: { readOnly: true } },
        { name: "orderPlan", type: "relationship", relationTo: "planner-plans", admin: { readOnly: true, description: "Plan being paid for; becomes the plan once payment is confirmed." } },
        { name: "orderAmount", type: "number", admin: { readOnly: true } },
        { name: "paymentId", type: "text", admin: { readOnly: true } },
        { name: "checkoutAt", type: "date", label: "Payment started", admin: { readOnly: true, description: "When they last opened the payment window. Used by Follow-ups." } },
        { name: "orderPaid", type: "checkbox", defaultValue: false, admin: { readOnly: true, description: "Ticked once this order's payment was applied." } },
        { name: "orderBundle", type: "checkbox", defaultValue: false, label: "Order includes the wedding invite", admin: { readOnly: true, description: "Planner + Invite bundle: paying also unlocks the linked invite on Premium." } },
        { name: "orderPack", type: "checkbox", defaultValue: false, label: "Order is the Shaadi pack", admin: { readOnly: true, description: "Shaadi pack: paying also unlocks the invite on Premium and a wedding photo gallery." } },
        { name: "packAt", type: "date", label: "Shaadi pack paid on", admin: { readOnly: true } },
        { name: "photoGallery", type: "text", label: "Photo gallery (its link)", admin: { readOnly: true, description: "The wedding photo gallery used from the planner's Photos page (or that came with the Shaadi pack). Opens at /p/<this>." } },
      ],
    },
    {
      type: "collapsible",
      label: "Automatic WhatsApp",
      admin: { initCollapsed: true },
      fields: [
        { type: "row", fields: [
          { name: "waCredits", type: "number", label: "WhatsApp credits", admin: { width: "50%", description: "Messages they can still send. Change it to give credits by hand." } },
          { name: "waInterestAt", type: "date", label: "Asked for auto WhatsApp", admin: { width: "50%", readOnly: true, description: "When they pressed “Tell me when it's ready”." } },
        ] },
        { name: "waOrderId", type: "text", index: true, label: "Credits order", admin: { readOnly: true } },
        { name: "waOrderCredits", type: "number", admin: { hidden: true } },
        { name: "waOrderAmount", type: "number", label: "Credits order amount (₹)", admin: { readOnly: true } },
        { name: "waOrderPaid", type: "checkbox", label: "Credits order paid", admin: { readOnly: true } },
        { name: "waPaymentId", type: "text", admin: { hidden: true } },
      ],
    },
    {
      name: "shareToken",
      type: "text",
      index: true,
      label: "Run sheet link code",
      admin: {
        readOnly: true,
        description: "Set when the couple shares their run sheet by link (pandoratemplates.com/planner/share/<code>). Empty = no link. The couple turns it on or off in the planner.",
      },
    },
    {
      type: "row",
      fields: [
        { name: "invite", type: "relationship", relationTo: "invites", index: true, label: "Wedding invite", admin: { readOnly: true, width: "50%", description: "The invite connected to this planner (guest list, functions and RSVPs stay in step)." } },
        { name: "crossSellAt", type: "date", label: "Invite offer emailed", admin: { readOnly: true, width: "50%" } },
      ],
    },
    // The whole planner (guests, budget, vendors…). Large, so hidden from the admin form.
    { name: "state", type: "json", admin: { hidden: true } },
  ],
};

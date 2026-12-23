import { APIError, type CollectionConfig } from "payload";
import { authenticated, nobody } from "@/lib/cms/access";

type BeforeChange = NonNullable<NonNullable<CollectionConfig["hooks"]>["beforeChange"]>[number];

/**
 * Changing an invite's link (from /admin or the couple's editor): clean it up, check it's free, and remember the
 * old link so guest links and the couple's edit link keep working (they forward to the new one).
 */
const changeLink: BeforeChange = async ({ data, originalDoc, req, operation }) => {
  if (operation !== "update" || !data || data.slug === undefined || !originalDoc || data.slug === originalDoc.slug) return data;
  // Loaded on demand so the Payload CLI (which loads this file) never imports server-only code.
  const { checkSlugShape, slugTaken } = await import("@/lib/invites");
  const { slug, error } = checkSlugShape(data.slug);
  if (error) throw new APIError(error, 400);
  if (slug === originalDoc.slug) {
    data.slug = slug;
    return data;
  }
  if (await slugTaken(req.payload, slug, originalDoc.id)) throw new APIError("That link is already taken. Please choose another.", 400);
  const before = ((originalDoc.previousSlugs as string[] | null) ?? []).filter((s) => s !== slug && s !== originalDoc.slug);
  data.slug = slug;
  data.previousSlugs = [...before, originalDoc.slug].slice(-10);
  return data;
};

/**
 * "Disconnect from planner" in /admin: the invite and its planner stop being linked (both sides), so the planner can
 * be connected to another invite. Nothing else changes: the invite keeps its guests and design, the planner its data,
 * and replies already received stay where they are. Guest links sent from this invite no longer reach the planner.
 */
export const disconnectPlanner: BeforeChange = async ({ data, originalDoc, req, operation }) => {
  if (operation !== "update" || !data?.disconnectPlanner) return data;
  data.disconnectPlanner = false;
  const plannerId = originalDoc?.planner && typeof originalDoc.planner === "object" ? (originalDoc.planner as { id?: unknown }).id : originalDoc?.planner;
  if (!plannerId) return data;
  const planner = (await req.payload.findByID({ collection: "planners" as never, id: String(plannerId), depth: 0, overrideAccess: true, req }).catch(() => null)) as { invite?: unknown } | null;
  const linked = planner?.invite && typeof planner.invite === "object" ? (planner.invite as { id?: unknown }).id : planner?.invite;
  if (planner && String(linked ?? "") === String(originalDoc?.id)) {
    await req.payload.update({ collection: "planners" as never, id: String(plannerId), data: { invite: null } as never, depth: 0, overrideAccess: true, req });
  }
  data.planner = null;
  data.plannerSyncAt = null;
  data.plannerNote = null;
  return data;
};

/**
 * "Connect to planner" in /admin: pick a customer planner and save. Checked before saving (the planner must exist and
 * not be connected to another invite); connected after saving with the planner's own Connect logic (see linkInvite).
 * Only an admin's own save from /admin (req.user) does this: hooks get the whole invite, so a pick that is still
 * stored must never act on the couple's editor saves or on the invite updates the connect itself makes.
 */
export const checkConnectPlanner: BeforeChange = async ({ data, originalDoc, req, operation }) => {
  const pick = data?.connectPlanner && typeof data.connectPlanner === "object" ? (data.connectPlanner as { id?: unknown }).id : data?.connectPlanner;
  if (operation !== "update" || !data || !pick || !req.user) return data;
  if (originalDoc?.planner || data.planner) throw new APIError("This invite is already connected to a planner. Disconnect it first.", 400);
  const planner = (await req.payload.findByID({ collection: "planners" as never, id: String(pick), depth: 0, overrideAccess: true, req }).catch(() => null)) as { invite?: unknown } | null;
  if (!planner) throw new APIError("That planner wasn't found.", 400);
  const linked = planner.invite && typeof planner.invite === "object" ? (planner.invite as { id?: unknown }).id : planner.invite;
  if (linked && String(linked) !== String(originalDoc?.id)) throw new APIError("That planner is already connected to another invite. Disconnect that invite first (its Wedding planner section).", 409);
  return data;
};

type AfterChange = NonNullable<NonNullable<CollectionConfig["hooks"]>["afterChange"]>[number];
export const connectPlannerNow: AfterChange = async ({ doc, req, operation, context }) => {
  const pick = doc?.connectPlanner && typeof doc.connectPlanner === "object" ? (doc.connectPlanner as { id?: unknown }).id : doc?.connectPlanner;
  if (operation !== "update" || !pick || context?.plannerConnect || !req.user || doc.planner) return doc;
  const planner = await req.payload.findByID({ collection: "planners" as never, id: String(pick), depth: 0, overrideAccess: true });
  const { linkInvite } = await import("@/lib/invitePlanner");
  await linkInvite(req.payload, planner as never, `admin:${String(pick)}`, "owner", doc as never);
  // Clear the pick and give the admin form the invite as it is now (connected, with the planner's guests).
  return req.payload.update({ collection: "invites", id: doc.id, data: { connectPlanner: null } as never, depth: 0, overrideAccess: true, context: { plannerConnect: true } });
};

/**
 * Package set by hand in /admin (no Razorpay payment): when an invite is switched to Paid, fill in the
 * package, paid date and expiry if they were left empty. Razorpay-confirmed payments also pass through here;
 * they already carry these values, so nothing changes for them.
 * Also sends the "your invite is live" email (live link + private edit link) when that box is ticked.
 */
const setPackageManually: BeforeChange = async ({ data, originalDoc, req, operation }) => {
  if (operation !== "update" || !data) return data;
  const status = data.paymentStatus ?? originalDoc?.paymentStatus;
  if (status === "paid" && originalDoc?.paymentStatus !== "paid") {
    if (!data.plan && !originalDoc?.plan) data.plan = "basic";
    if (!data.paidAt) data.paidAt = new Date().toISOString();
    if (!data.expiresAt) {
      // Loaded on demand so the Payload CLI (which loads this file) never imports server-only code.
      const { getPlanConfig } = await import("@/lib/invites");
      const { months } = await getPlanConfig(req.payload);
      const exp = new Date();
      exp.setMonth(exp.getMonth() + months);
      data.expiresAt = exp.toISOString();
    }
  }
  if (data.emailLive) {
    const id = originalDoc?.id;
    const full = id ? await req.payload.findByID({ collection: "invites", id, depth: 0, overrideAccess: true }) : null;
    if (!full) throw new APIError("Save the invite first.", 400);
    if (status !== "paid") throw new APIError("Set Payment status to Paid (live) before emailing the live link.", 400);
    const email = data.contactEmail ?? full.contactEmail;
    if (!email) throw new APIError("Add the couple's email under Payment details first.", 400);
    const { sendInviteLiveEmail, getPlanConfig } = await import("@/lib/invites");
    const { months } = await getPlanConfig(req.payload);
    await sendInviteLiveEmail({ ...full, contactEmail: email }, months);
    data.emailLive = false;
    data.lastEmailedAt = new Date().toISOString();
  }
  return data;
};

// Tick "Email the couple now" and save: sends them their draft link (with the promo code, if you typed one).
const emailCoupleNow: BeforeChange = async ({ data, originalDoc, req }) => {
  if (!data?.emailNow) return data;
  const id = originalDoc?.id;
  const full = id ? await req.payload.findByID({ collection: "invites", id, depth: 0, overrideAccess: true }) : null;
  if (!full) throw new APIError("Save the invite first.", 400);
  if (full.paymentStatus === "paid") throw new APIError("This couple has already paid.", 400);
  const email = data.contactEmail ?? full.contactEmail;
  if (!email) throw new APIError("Add the couple's email under Payment details first.", 400);
  // Loaded on demand so the Payload CLI (which loads this file) never imports server-only code.
  const { emailCouple } = await import("@/lib/inviteEmail");
  await emailCouple(req.payload, { ...full, contactEmail: email }, { kind: "reminder", promo: data.emailPromo ?? undefined });
  data.emailNow = false;
  data.lastEmailedAt = new Date().toISOString();
  data.reminderCount = (full.reminderCount ?? 0) + 1;
  return data;
};

const planOptions = [
  { label: "Basic", value: "basic" },
  { label: "Premium", value: "premium" },
  { label: "Royal", value: "royal" },
];

/** Wedding invites made with the invite maker (/shaadi). Created and edited through /api/shaadi, never the public Payload API. */
export const Invites: CollectionConfig = {
  slug: "invites",
  admin: {
    group: "Wedding invites",
    useAsTitle: "names",
    defaultColumns: ["names", "links", "paymentStatus", "plan", "amount", "contactEmail", "createdAt"],
    listSearchableFields: ["names", "slug", "contactEmail", "orderId"],
    description:
      "Every invite has Preview, Edit and Live links. To give a couple a package without an online payment: open the invite, set Payment status to Paid (live), choose the package and save.",
  },
  defaultSort: "-createdAt",
  access: { read: authenticated, create: nobody, update: authenticated, delete: authenticated },
  hooks: { beforeChange: [setPackageManually, emailCoupleNow, changeLink, disconnectPlanner, checkConnectPlanner], afterChange: [connectPlannerNow] },
  fields: [
    {
      name: "links",
      type: "ui",
      label: "Links",
      admin: {
        components: {
          Field: "@/components/admin/InviteLinks#InviteLinksField",
          Cell: "@/components/admin/InviteLinks#InviteLinksCell",
        },
      },
    },
    {
      type: "collapsible",
      label: "Email the couple",
      admin: { initCollapsed: false },
      fields: [
        { name: "emailNow", type: "checkbox", defaultValue: false, label: "Email the couple now", admin: { description: "Tick this and save to send them a reminder with a link to finish their invite. Needs their email below." } },
        { name: "emailPromo", type: "text", label: "Promo code to include (optional)", admin: { description: "An active code from Affiliates, e.g. SHAADI20. Leave empty to use the default from Invite plans & prices." } },
        { name: "lastEmailedAt", type: "date", admin: { readOnly: true } },
        { name: "reminderCount", type: "number", defaultValue: 0, admin: { readOnly: true } },
      ],
    },
    {
      name: "slug",
      type: "text",
      label: "Invite link",
      required: true,
      unique: true,
      index: true,
      admin: {
        description:
          "pandoratemplates.com/i/<this>. Change it any time, e.g. aanya-weds-rohan (letters, numbers and dashes). The old link keeps working and forwards to the new one.",
      },
    },
    {
      name: "previousSlugs",
      type: "text",
      hasMany: true,
      index: true,
      label: "Old links",
      admin: { readOnly: true, description: "Earlier links for this invite. They still open it." },
    },
    { name: "names", type: "text", admin: { readOnly: true } },
    {
      type: "collapsible",
      label: "Package",
      admin: { initCollapsed: false, description: "Edit freely, with or without a payment. Changes apply to the couple's invite as soon as you save." },
      fields: [
        {
          type: "row",
          fields: [
            {
              name: "paymentStatus",
              type: "select",
              defaultValue: "created",
              index: true,
              options: [
                { label: "Not paid (draft)", value: "created" },
                { label: "Paid (live)", value: "paid" },
                { label: "Refunded", value: "refunded" },
              ],
              admin: { description: "Paid (live) makes the invite public and unlocks sharing." },
            },
            { name: "plan", type: "select", label: "Package bought", options: planOptions, admin: { description: "Upgrade or downgrade any time." } },
          ],
        },
        {
          type: "row",
          fields: [
            { name: "paidAt", type: "date", admin: { description: "Set automatically when marked Paid. You can change it." } },
            { name: "expiresAt", type: "date", admin: { description: "The invite stops showing after this date (set automatically when marked Paid). Change it to extend." } },
          ],
        },
        { name: "publishedAt", type: "date", label: "Last saved live", admin: { readOnly: true, description: "When the couple last pressed Save. Guests see that version; later edits stay a draft until the next Save." } },
        { name: "amount", type: "number", admin: { description: "Rupees received. Razorpay fills this in; type it yourself for cash, UPI or complimentary packages." } },
        { name: "manualNote", type: "textarea", label: "Admin note", admin: { description: "Optional, only you see it. E.g. “Paid ₹1,999 by UPI on 14 Nov” or “Complimentary”." } },
        { name: "emailLive", type: "checkbox", defaultValue: false, label: "Email the couple their live link and edit link", admin: { description: "Tick and save. Needs Payment status = Paid (live) and their email below." } },
      ],
    },
    {
      type: "collapsible",
      label: "Payment details",
      admin: { initCollapsed: true },
      fields: [
        { name: "contactEmail", type: "email" },
        { name: "contactPhone", type: "text", label: "Mobile", admin: { description: "Given at checkout, when they typed one." } },
        { name: "promoCode", type: "text", admin: { readOnly: true } },
        { name: "orderId", type: "text", index: true, admin: { readOnly: true } },
        {
          name: "orderPlan",
          type: "select",
          options: planOptions,
          admin: { readOnly: true, description: "The plan being paid for; becomes the plan once payment is confirmed" },
        },
        { name: "paymentId", type: "text", admin: { readOnly: true } },
        { name: "checkoutAt", type: "date", label: "Payment started", admin: { readOnly: true, description: "When they last opened the payment window. Used by Follow-ups." } },
      ],
    },
    {
      type: "collapsible",
      label: "Wedding planner",
      admin: { initCollapsed: true, description: "Set when the couple connects this invite to their online wedding planner. The planner then keeps the guest list and functions up to date, and RSVPs flow back into it." },
      fields: [
        { name: "planner", type: "relationship", relationTo: "planners", index: true, admin: { readOnly: true } },
        { name: "plannerSyncAt", type: "date", admin: { readOnly: true, description: "Last time the planner changed this invite's draft (names, date or functions)." } },
        { name: "plannerNote", type: "text", admin: { readOnly: true, description: "What the planner changed, shown to the couple in the editor until they publish." } },
        { name: "crossSellAt", type: "date", label: "Planner offer emailed", admin: { readOnly: true } },
        {
          name: "connectPlanner",
          type: "relationship",
          relationTo: "planners",
          label: "Connect to planner",
          admin: {
            condition: (d) => !d?.planner,
            description:
              "Pick the customer's planner and save to connect them, the same as the planner's own Connect button: guests on this invite that the planner doesn't have are added to it, then the planner keeps the names, date, functions and guests in step and RSVPs flow into it. The planner must not be connected to another invite.",
          },
        },
        {
          name: "disconnectPlanner",
          type: "checkbox",
          defaultValue: false,
          label: "Disconnect from planner",
          admin: {
            condition: (d) => Boolean(d?.planner),
            description:
              "Tick and save to unlink this invite from its planner, e.g. to connect the planner to a different invite. The invite keeps its guests and design; guest links sent from it stop sending RSVPs to the planner.",
          },
        },
      ],
    },
    // The couple's private edit key. Never returned by the API or shown in the admin.
    { name: "editToken", type: "text", access: { read: () => false, update: () => false }, admin: { hidden: true } },
    // The whole design (names, theme, events, photos, guests…). Large, so hidden from the admin form.
    // `state` is the draft the editor autosaves; `published` is what guests see (set by the Save button).
    { name: "state", type: "json", required: true, admin: { hidden: true } },
    { name: "published", type: "json", admin: { hidden: true } },
    // Which editor tab/device may currently save (one at a time) and when it last checked in.
    { name: "editSid", type: "text", admin: { hidden: true } },
    { name: "editAt", type: "date", admin: { hidden: true } },
  ],
};

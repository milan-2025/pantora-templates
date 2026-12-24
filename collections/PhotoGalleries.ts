import type { CollectionConfig } from "payload";
import { authenticated, nobody } from "@/lib/cms/access";
import { keepOwnLimits, ownLimitField } from "@/lib/cms/ownLimitField";

type BeforeChange = NonNullable<NonNullable<CollectionConfig["hooks"]>["beforeChange"]>[number];
type AfterDelete = NonNullable<NonNullable<CollectionConfig["hooks"]>["afterDelete"]>[number];

/** A plan set by hand in /admin (no online payment): fill in the paid date and expiry if they were left empty. */
const setPlanManually: BeforeChange = async ({ data, originalDoc, req, operation }) => {
  if (operation !== "update" || !data) return data;
  const status = data.paymentStatus ?? originalDoc?.paymentStatus;
  const plan = data.plan ?? originalDoc?.plan;
  if (status === "paid" && originalDoc?.paymentStatus !== "paid") {
    if (!plan || plan === "free") data.plan = "basic";
    if (!data.paidAt) data.paidAt = new Date().toISOString();
    if (!data.expiresAt || data.expiresAt === originalDoc?.expiresAt) {
      // Loaded on demand so the Payload CLI (which loads this file) never imports server-only code.
      const { getPhotoPlans } = await import("@/lib/photos/plans");
      const { plans } = await getPhotoPlans(req.payload);
      const months = plans.find((p) => p.id === (data.plan ?? plan))?.months ?? 12;
      const exp = new Date();
      exp.setMonth(exp.getMonth() + months);
      data.expiresAt = exp.toISOString();
    }
    data.state = "active";
  }
  return data;
};

/** Deleting a gallery in /admin also deletes its photos and videos from storage. */
const removeFiles: AfterDelete = async ({ doc, req }) => {
  const { purgeGalleryFiles } = await import("@/lib/photos/server");
  await purgeGalleryFiles(req.payload, String(doc.id)).catch((e) => console.error("[photos] purge after delete", e));
};

/** Wedding photo galleries (/photos). Created and changed through /api/photos, never the public Payload API. */
export const PhotoGalleries: CollectionConfig = {
  slug: "photo-galleries",
  labels: { singular: "Photo gallery", plural: "Photo galleries" },
  admin: {
    group: "Wedding photos",
    useAsTitle: "names",
    defaultColumns: ["names", "dashboardLink", "slug", "plan", "paymentStatus", "photoCount", "storageMb", "expiresAt", "contactEmail"],
    listSearchableFields: ["names", "slug", "contactEmail", "orderId"],
    description:
      "Guests open pandoratemplates.com/p/<link>. A Free gallery's days start with its first photo. When a gallery goes offline its photos are kept for 14 days (free) or 31 days (paid), then deleted; change these in Photo gallery plans & prices. To give a couple a plan without an online payment: open the gallery, set Payment status to Paid, choose the plan and save. Deleting a gallery deletes its files too.",
  },
  defaultSort: "-createdAt",
  access: { read: authenticated, create: nobody, update: authenticated, delete: authenticated },
  hooks: { beforeChange: [setPlanManually, keepOwnLimits("ownMaxPhotos", "ownVideoGb")], afterDelete: [removeFiles] },
  fields: [
    {
      name: "dashboardLink",
      type: "ui",
      label: "Open",
      admin: { components: { Field: "@/components/admin/PhotoGalleryLinks#PhotoGalleryLinksField", Cell: "@/components/admin/PhotoGalleryLinks#PhotoGalleryLinksCell" } },
    },
    {
      type: "row",
      fields: [
        { name: "names", type: "text", required: true, label: "Couple", admin: { width: "50%" } },
        { name: "slug", type: "text", required: true, unique: true, index: true, label: "Link (after /p/)", admin: { width: "50%" } },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "contactEmail", type: "email", index: true, admin: { width: "50%" } },
        { name: "phone", type: "text", admin: { width: "25%" } },
        { name: "weddingDate", type: "date", admin: { width: "25%", date: { pickerAppearance: "dayOnly" } } },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "plan",
          type: "select",
          defaultValue: "free",
          options: [
            { label: "Free", value: "free" },
            { label: "Basic", value: "basic" },
            { label: "Premium", value: "premium" },
            { label: "Royal", value: "royal" },
          ],
          admin: { width: "25%" },
        },
        {
          name: "paymentStatus",
          type: "select",
          defaultValue: "unpaid",
          options: [
            { label: "Not paid (free)", value: "unpaid" },
            { label: "Paid", value: "paid" },
          ],
          admin: { width: "25%" },
        },
        { name: "expiresAt", type: "date", label: "Online until", admin: { width: "25%" } },
        {
          name: "state",
          type: "select",
          defaultValue: "active",
          options: [
            { label: "Active", value: "active" },
            { label: "Expired (hidden from guests)", value: "expired" },
            { label: "Files deleted", value: "purged" },
          ],
          admin: { width: "25%" },
        },
      ],
    },
    {
      type: "collapsible",
      label: "Limits for this gallery only",
      admin: { initCollapsed: false, description: "Give this couple more, less or no limit, whatever their plan. It stays until you set it back to “Same as plan”. Lowering a limit never deletes a photo or video. Remember that more photos and video cost storage." },
      fields: [
        {
          type: "row",
          fields: [
            ownLimitField({ name: "ownMaxPhotos", label: "Photos", kind: "gallery", width: "50%", lower: "They keep every photo but can't add more." }),
            ownLimitField({ name: "ownVideoGb", label: "Video (GB)", kind: "gallery", width: "50%", decimals: true, lower: "They keep every video but can't add more." }),
          ],
        },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "photoCount", type: "number", defaultValue: 0, admin: { width: "25%", readOnly: true } },
        { name: "videoCount", type: "number", defaultValue: 0, admin: { width: "25%", readOnly: true } },
        { name: "storageMb", type: "number", defaultValue: 0, label: "Storage used (MB)", admin: { width: "25%", readOnly: true } },
        { name: "videoMb", type: "number", defaultValue: 0, label: "Of which video (MB)", admin: { width: "25%", readOnly: true } },
      ],
    },
    {
      type: "collapsible",
      label: "Gallery settings (the couple changes these)",
      admin: { initCollapsed: true },
      fields: [
        { name: "albums", type: "json", admin: { description: "[{ id, name, cover? }] in the order guests see them. cover = the item id of the album's cover photo." } },
        { name: "cover", type: "text", label: "Cover photo (item id)" },
        { name: "message", type: "textarea", label: "Message to guests" },
        { name: "pinHash", type: "text", label: "Guest PIN (hashed)", admin: { readOnly: true, description: "Set by the couple. Empty = no PIN." } },
        { name: "guestUploads", type: "checkbox", defaultValue: false, label: "Guests may add photos" },
        { name: "allowDownload", type: "checkbox", defaultValue: true, label: "Guests may download photos" },
        { name: "inviteSlug", type: "text", label: "Linked wedding invite (its link)" },
        {
          name: "faceSettings",
          type: "json",
          label: "Face sorting (People)",
          admin: { description: "{ on, scanUploads, guestScan, findMe, arrange, download, consentAt }. The couple changes these in the People tab." },
        },
        { name: "book", type: "json", label: "Photo book", admin: { readOnly: true, description: "The pages the couple arranged in the Photo book tab." } },
      ],
    },
    {
      type: "collapsible",
      label: "Payment details",
      admin: { initCollapsed: true },
      fields: [
        { name: "orderId", type: "text", index: true, admin: { readOnly: true } },
        { name: "orderPlan", type: "text", admin: { readOnly: true, description: "The plan (or 'renew' or 'book') being paid for in the last order." } },
        { name: "manualNote", type: "textarea", label: "Admin note", admin: { description: "Optional, only you see it. \"Shaadi pack\" is added when the gallery came with a wedding planner Shaadi pack." } },
        { name: "amount", type: "number", admin: { readOnly: true } },
        { name: "promoCode", type: "text", admin: { readOnly: true } },
        { name: "paymentId", type: "text", admin: { readOnly: true } },
        { name: "bookPaidAt", type: "date", label: "Photo book bought", admin: { description: "Set when the book is bought on its own. Fill it in to give the book for free." } },
        { name: "checkoutAt", type: "date", label: "Payment started", admin: { readOnly: true, description: "When they last opened the payment window. Used by Follow-ups." } },
        { name: "lastPaidOrder", type: "text", admin: { readOnly: true } },
        { name: "paidAt", type: "date", admin: { readOnly: true } },
      ],
    },
    {
      type: "collapsible",
      label: "Internal",
      admin: { initCollapsed: true },
      fields: [
        { name: "editToken", type: "text", index: true, admin: { readOnly: true, description: "The couple's private key. Never share it." } },
        { name: "freeStartedAt", type: "date", label: "Free days started", admin: { readOnly: true, description: "Free galleries: set when the couple adds their first photo. The free days count from here." } },
        { name: "reminderSentAt", type: "date", admin: { readOnly: true } },
        { name: "offlineMailAt", type: "date", label: "'Gallery offline' email sent", admin: { readOnly: true } },
        { name: "deleteWarnAt", type: "date", label: "Last deletion warning sent", admin: { readOnly: true } },
        { name: "purgedAt", type: "date", admin: { readOnly: true } },
        { name: "source", type: "text", admin: { readOnly: true } },
        { name: "sawDemo", type: "checkbox", label: "Saw the sample gallery before signing up", admin: { readOnly: true } },
        { name: "guestMailAt", type: "date", label: "Last 'new guest photos' email", admin: { readOnly: true, description: "At most one every 6 hours." } },
        { name: "planner", type: "text", index: true, label: "Wedding planner (id)", admin: { readOnly: true, description: "Set when the gallery is used from a wedding planner's Photos page." } },
      ],
    },
  ],
};

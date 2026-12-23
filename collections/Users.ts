import type { CollectionConfig } from "payload";
import { authenticated } from "@/lib/cms/access";
import { firstUserIsOwner, guardAdminLogin, keepAnOwner, keepAnOwnerOnDelete, ownerField, ownerOrSelf, ownersOnly } from "@/lib/cms/adminAuth";

export const Users: CollectionConfig = {
  slug: "users",
  labels: { singular: "Admin user", plural: "Admin users" },
  // No Payload lockout (anyone could lock a known admin email); lib/cms/adminAuth.ts limits tries per network and email.
  auth: { maxLoginAttempts: 0 },
  admin: { useAsTitle: "email", group: "Settings", defaultColumns: ["email", "name", "role"] },
  access: {
    read: authenticated,
    create: ownersOnly,
    update: ownerOrSelf,
    delete: ownersOnly,
  },
  hooks: { beforeOperation: [guardAdminLogin], beforeChange: [firstUserIsOwner, keepAnOwner], beforeDelete: [keepAnOwnerOnDelete] },
  fields: [
    { name: "name", type: "text" },
    {
      name: "role",
      type: "select",
      defaultValue: "editor",
      options: [
        { label: "Owner (manages admin users)", value: "owner" },
        { label: "Editor (shop and content)", value: "editor" },
      ],
      access: { create: ownerField, update: ownerField },
      admin: {
        position: "sidebar",
        description: "Only owners can add, remove or change admin users. Admins made before roles existed count as owners until you pick one.",
      },
    },
  ],
};

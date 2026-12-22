import type { CollectionConfig } from "payload";
import { authenticated, nobody } from "@/lib/cms/access";

/**
 * Photo IDs guests send for hotel check-in. The picture itself is an encrypted file in storage: it can't be opened from
 * here, only by the couple in their planner. Rows and files are deleted by the daily job a few days after the wedding.
 */
export const GuestIds: CollectionConfig = {
  slug: "guest-ids",
  labels: { singular: "Guest ID", plural: "Guest IDs" },
  admin: {
    group: "Wedding planner",
    useAsTitle: "name",
    defaultColumns: ["name", "family", "type", "planner", "createdAt"],
    description: "Photo IDs guests sent for hotel check-in. For privacy, pictures can only be opened by the couple in their planner. They delete themselves a few days after the wedding.",
  },
  defaultSort: "-createdAt",
  access: { read: authenticated, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: "planner", type: "relationship", relationTo: "planners", required: true, index: true },
    { name: "family", type: "text", index: true },
    { name: "name", type: "text" },
    { name: "type", type: "text" },
    { name: "by", type: "text", index: true, admin: { description: "The guest app link it came from, or 'planner' when the couple added it" } },
    { name: "consentAt", type: "date", admin: { description: "When the sender agreed to it being shared with the hotel" } },
    { name: "ref", type: "text", admin: { hidden: true } },
    { name: "size", type: "number", admin: { hidden: true } },
  ],
};

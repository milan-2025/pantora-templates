import type { CollectionConfig } from "payload";
import { authenticated } from "@/lib/cms/access";

/**
 * What you did about each person on /admin/follow-ups: status, next date and history of messages.
 * Who is on that page is worked out live from the products' own records (lib/followups/), never copied here.
 */
export const FollowUps: CollectionConfig = {
  slug: "follow-ups",
  labels: { singular: "Follow-up", plural: "Follow-ups" },
  // Used through the Follow-ups page, so it needs no menu entry of its own.
  admin: { hidden: true, useAsTitle: "contact" },
  access: { read: authenticated, create: authenticated, update: authenticated, delete: authenticated },
  fields: [
    { name: "contact", type: "text", required: true, unique: true, index: true, admin: { description: "Their email, or tel:<number> when we only have a phone." } },
    { name: "status", type: "select", defaultValue: "new", options: ["new", "contacted", "interested", "closed"] },
    { name: "nextAt", type: "date" },
    { name: "firstContactedAt", type: "date" },
    { name: "lastContactedAt", type: "date" },
    { name: "closedAt", type: "date" },
    { name: "log", type: "json" },
  ],
};

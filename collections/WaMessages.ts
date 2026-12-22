import type { CollectionConfig } from "payload";
import { authenticated, nobody } from "@/lib/cms/access";

/** Every automatic WhatsApp message: waiting, sent, delivered, read or failed, and the guest's answer. */
export const WaSends: CollectionConfig = {
  slug: "wa-sends",
  labels: { singular: "WhatsApp message", plural: "WhatsApp messages" },
  admin: { group: "Wedding planner", useAsTitle: "name", defaultColumns: ["name", "kind", "status", "answer", "planner", "createdAt"], description: "Messages sent by the planner's automatic WhatsApp. Failed ones give the couple their credit back." },
  defaultSort: "-createdAt",
  access: { read: authenticated, create: nobody, update: nobody, delete: authenticated },
  fields: [
    { name: "planner", type: "relationship", relationTo: "planners", required: true, index: true },
    { name: "kind", type: "text", index: true },
    { name: "lang", type: "text" },
    { name: "phone", type: "text", index: true },
    { name: "name", type: "text" },
    { name: "guests", type: "json", admin: { hidden: true } },
    { name: "params", type: "json", admin: { hidden: true } },
    { name: "status", type: "select", index: true, defaultValue: "queued", options: ["queued", "sending", "sent", "delivered", "read", "failed", "cancelled"] },
    { name: "answer", type: "text" },
    { name: "error", type: "text" },
    { name: "waId", type: "text", index: true, admin: { hidden: true } },
    { name: "tries", type: "number", defaultValue: 0, admin: { hidden: true } },
    { name: "claimedAt", type: "date", admin: { hidden: true } },
  ],
};

/** Numbers that replied STOP. No planner can message them until they reply START. */
export const WaOptOuts: CollectionConfig = {
  slug: "wa-optouts",
  labels: { singular: "WhatsApp opt-out", plural: "WhatsApp opt-outs" },
  admin: { group: "Wedding planner", useAsTitle: "phone", description: "People who replied STOP to an automatic message. They never get another one, from any wedding, unless they reply START." },
  access: { read: authenticated, create: authenticated, update: nobody, delete: authenticated },
  fields: [{ name: "phone", type: "text", required: true, unique: true, index: true }],
};

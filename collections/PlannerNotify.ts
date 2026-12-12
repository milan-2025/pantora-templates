import type { CollectionConfig } from "payload";
import { nobody } from "@/lib/cms/access";

/**
 * One row per person per planner: their notification settings, phone push subscriptions and recent
 * notifications (lib/planner/notifyServer.ts). Kept apart from the planner itself so sending a
 * notification never rewrites (or races with) the couple's plan. Internal.
 */
export const PlannerNotify: CollectionConfig = {
  slug: "planner-notify",
  admin: { hidden: true },
  access: { read: nobody, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: "planner", type: "text", required: true, index: true },
    { name: "email", type: "text", required: true, index: true },
    { name: "prefs", type: "json" },
    { name: "subs", type: "json" },
    { name: "inbox", type: "json" },
    { name: "lastDaily", type: "text" },
    // Secret part of this person's calendar link (/api/planner/cal/<token>.ics); empty when turned off.
    { name: "calToken", type: "text", index: true },
  ],
};

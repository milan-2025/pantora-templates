import type { GlobalConfig } from "payload";
import { authenticated } from "@/lib/cms/access";
import { DEFAULT_PACKS } from "@/lib/waAuto/core";

/** Automatic WhatsApp messages in the wedding planner: the on/off switch, who may try it, and what credits cost. */
export const WaSettings: GlobalConfig = {
  slug: "wa-settings",
  label: "Automatic WhatsApp",
  admin: {
    group: "Wedding planner",
    description: "Invitations, reminders and updates sent by WhatsApp itself, with one-tap RSVP buttons. Set it up first with docs/planner/AUTOMATIC_WHATSAPP.md, try it with your own planner in Testing, then switch it on.",
  },
  access: { read: authenticated, update: authenticated },
  fields: [
    {
      name: "mode", type: "select", required: true, defaultValue: "soon", label: "Who can use it",
      options: [{ label: "Nobody yet: couples see “Coming soon”", value: "soon" }, { label: "Testing: only the emails below", value: "test" }, { label: "Everyone", value: "on" }],
    },
    { name: "testers", type: "textarea", label: "Testers' emails", admin: { description: "One per line: the emails that own the planners you're testing with. Give them credits under Customer planners → WhatsApp credits.", condition: (d) => d?.mode === "test" } },
    {
      name: "packs", type: "array", label: "Credit packs", maxRows: 6, defaultValue: DEFAULT_PACKS.map(({ credits, price }) => ({ credits, price })),
      admin: { description: "One credit = one message to one number. Meta charges you for each message delivered, so keep the price per credit above that." },
      fields: [{ type: "row", fields: [{ name: "credits", type: "number", required: true, min: 1, label: "Messages" }, { name: "price", type: "number", required: true, min: 1, label: "Price (₹)" }] }],
    },
  ],
};

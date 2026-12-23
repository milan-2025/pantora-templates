import type { GlobalConfig } from "payload";
import { anyone, authenticated } from "@/lib/cms/access";
import { DEFAULT_PRO } from "@/lib/planner/proCore";

/** Planner Pro: what wedding planners pay, how many weddings run at once and how many people are on the team. */
export const ProPlans: GlobalConfig = {
  slug: "pro-plans",
  label: "Planner Pro plans",
  admin: { group: "Wedding planner", description: "For wedding planners who run many weddings (/planner-pro). Changes apply to new payments; weddings and team limits apply straight away." },
  access: { read: anyone, update: authenticated },
  fields: [
    { type: "row", fields: [
      { name: "trialDays", type: "number", min: 1, defaultValue: DEFAULT_PRO.trialDays, label: "Free trial (days)", admin: { width: "50%" } },
      { name: "trialWeddings", type: "number", min: 1, defaultValue: DEFAULT_PRO.trialWeddings, label: "Weddings during the trial", admin: { width: "50%" } },
    ] },
    {
      name: "plans", type: "array", minRows: 3, maxRows: 3, labels: { singular: "Plan", plural: "Plans" }, admin: { initCollapsed: true },
      defaultValue: DEFAULT_PRO.plans.map(({ id, on: _on, ...p }) => ({ planId: id, on: true, ...p })),
      fields: [
        { type: "row", fields: [
          { name: "planId", type: "select", required: true, label: "Plan", options: DEFAULT_PRO.plans.map((p) => ({ label: p.name, value: p.id })), admin: { width: "33%", description: "Leave as it is" } },
          { name: "name", type: "text", required: true, admin: { width: "34%" } },
          { name: "price", type: "number", required: true, min: 1, label: "Price (₹)", admin: { width: "33%" } },
        ] },
        { type: "row", fields: [
          { name: "days", type: "number", required: true, min: 1, label: "Valid for (days)", admin: { width: "33%" } },
          { name: "weddings", type: "number", required: true, min: 1, label: "Weddings open at once", admin: { width: "34%" } },
          { name: "team", type: "number", required: true, min: 0, label: "Team members", admin: { width: "33%" } },
        ] },
        { type: "row", fields: [
          { name: "tagline", type: "text", admin: { width: "50%" } },
          { name: "badge", type: "text", admin: { width: "25%" } },
          { name: "on", type: "checkbox", defaultValue: true, label: "On sale", admin: { width: "25%" } },
        ] },
      ],
    },
  ],
};

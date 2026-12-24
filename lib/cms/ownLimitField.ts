import type { CollectionConfig, NumberField } from "payload";
import { NO_LIMIT } from "@/lib/ownLimits";

type BeforeChange = NonNullable<NonNullable<CollectionConfig["hooks"]>["beforeChange"]>[number];

/** What the admin is looking at, so the field can show the plan's own limit and how much is used (app/api/planner/admin-limits). */
export type OwnLimitKind = "planner" | "guestapp" | "gallery" | "studio";

/** "Same as the plan / own number / no limit" for one customer. See lib/ownLimits.ts for what the number means. */
export function ownLimitField(o: { name: string; label: string; kind: OwnLimitKind; limit?: string; lower: string; decimals?: boolean; width?: string }): NumberField {
  return {
    name: o.name,
    type: "number",
    label: o.label,
    validate: (v: number | null | undefined) =>
      v == null || v === NO_LIMIT || (v >= 0 && (o.decimals || Number.isInteger(v))) || (o.decimals ? "Type 0 or more" : "Type a whole number, 0 or more"),
    admin: {
      width: o.width ?? "33%",
      components: { Field: { path: "@/components/admin/OwnLimit#OwnLimitField", clientProps: { kind: o.kind, limit: o.limit ?? o.name, lower: o.lower, decimals: Boolean(o.decimals) } } },
    },
  };
}

/**
 * Only an admin's save changes these fields. The apps' own saves (the couple's edits, payments) leave them out of the
 * write, so one that lands at the same moment as an admin's can't put the old limits back. A payment that clears an
 * outgrown limit says so with context.ownLimits.
 */
export const keepOwnLimits = (...names: string[]): BeforeChange => ({ data, req, operation, context }) => {
  if (operation === "update" && data && !req.user && !context?.ownLimits) for (const n of names) delete data[n];
  return data;
};

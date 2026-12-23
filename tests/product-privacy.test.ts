import { describe, it, expect } from "vitest";
import type { Field } from "payload";
import { Products } from "@/collections/Products";

/**
 * Products are public through /api/products, so what buyers pay for (files and links) and admin-only numbers
 * must be readable by signed-in admins only. A field that loses its access rule would hand the paid link to anyone.
 */
type AnyField = Field & { name?: string; fields?: Field[]; tabs?: { name?: string; fields: Field[] }[]; access?: { read?: (a: unknown) => unknown } };

function find(fields: Field[], path: string[]): AnyField | undefined {
  for (const raw of fields) {
    const f = raw as AnyField;
    if (f.type === "tabs") {
      for (const t of f.tabs ?? []) {
        const hit = t.name ? (t.name === path[0] ? find(t.fields, path.slice(1)) : undefined) : find(t.fields, path);
        if (hit) return hit;
      }
      continue;
    }
    if (!f.name && f.fields) {
      const hit = find(f.fields, path);
      if (hit) return hit;
      continue;
    }
    if (f.name === path[0]) return path.length === 1 ? f : f.fields ? find(f.fields, path.slice(1)) : undefined;
  }
  return undefined;
}

const PRIVATE = ["downloadFile", "googleSheetsCopyUrl", "extraFiles", "bonus.file", "bonus.link", "salesCounter.previousSales"];

describe("product fields that stay private", () => {
  for (const path of PRIVATE) {
    it(`${path} is hidden from visitors and shown to admins`, () => {
      const field = find(Products.fields, path.split("."));
      expect(field, `field ${path} not found`).toBeTruthy();
      const read = field!.access?.read;
      expect(typeof read).toBe("function");
      expect(read!({ req: { user: null } })).toBe(false);
      expect(read!({ req: { user: { id: "admin" } } })).toBe(true);
    });
  }

  it("leaves what the sales page shows readable", () => {
    for (const path of ["name", "price", "bonus.title", "salesCounter.show"]) {
      const field = find(Products.fields, path.split("."));
      expect(field, `field ${path} not found`).toBeTruthy();
      expect(field!.access?.read).toBeUndefined();
    }
  });
});

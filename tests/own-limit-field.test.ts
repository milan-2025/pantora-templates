// @vitest-environment happy-dom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let value: number | null = null;
const form: Record<string, { value: unknown }> = { plan: { value: "fam" }, status: { value: "paid" } };
vi.mock("@payloadcms/ui", () => ({
  FieldLabel: ({ label }: { label: string }) => createElement("label", null, label),
  useDocumentInfo: () => ({ id: "p1", lastUpdateTime: 1 }),
  useField: () => { const [v, set] = useState<number | null>(value); return { value: v, setValue: (x: number | null) => { value = x; set(x); }, showError: false, disabled: false }; },
  useFormFields: (pick: (s: unknown[]) => unknown) => pick([form]),
}));
vi.mock("@payloadcms/ui/shared", () => ({ mergeFieldStyles: () => ({}) }));
import { OwnLimitField, OwnLimitLinks } from "@/components/admin/OwnLimit";

const info = {
  plans: { fam: { name: "Family", limits: { guests: 500, tasks: null } }, grand: { name: "Grand", limits: { guests: null, tasks: null } } },
  used: { guests: 120, tasks: 4 }, links: [{ label: "Photo gallery (photos, video)", href: "/admin/collections/photo-galleries/g1" }],
};
beforeEach(() => { value = null; form.plan.value = "fam"; document.body.innerHTML = "<div id=x></div>"; vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => info }))); });
const draw = async (limit = "guests", what: unknown = OwnLimitField) => {
  const box = document.getElementById("x")!;
  await act(async () => { createRoot(box).render(createElement(what as never, { field: { name: "ownGuests", label: "Guests (people)" }, path: "ownGuests", kind: "planner", limit, lower: "They keep what they have but can't add more." } as never)); });
  return box;
};
const pick = (box: HTMLElement, v: string) => act(async () => { const s = box.querySelector("select")!; s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); });
const type = (box: HTMLElement, v: string) => act(async () => {
  const i = box.querySelector("input")!;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(i), "value")!.set!.call(i, v); // past React's own tracking, as a real keystroke is
  i.dispatchEvent(new Event("input", { bubbles: true }));
});

it("shows the plan's limit and what is used, and sets an own number, no limit, and back", async () => {
  const box = await draw();
  expect(box.textContent).toContain("Same as plan (500)");
  expect(box.textContent).toContain("Using 120 now.");
  expect(box.querySelector("input")).toBeNull();
  await pick(box, "own");
  expect(value).toBe(500); // starts from the plan's
  await type(box, "800");
  expect(value).toBe(800);
  expect(box.textContent).toContain("The Family plan gives 500.");
  expect(box.textContent).not.toContain("can't add more");
  await type(box, "50");
  expect(box.textContent).toContain("They keep what they have but can't add more.");
  await type(box, ""); // an empty box while typing keeps the box open
  expect(value).toBeNull();
  expect(box.querySelector("input")).not.toBeNull();
  await pick(box, "none");
  expect(value).toBe(-1);
  await pick(box, "plan");
  expect(value).toBeNull();
});
it("a limit the plan doesn't cap starts from what is used, and 0 is a real limit", async () => {
  const box = await draw("tasks");
  expect(box.textContent).toContain("Same as plan (no limit)");
  await pick(box, "own");
  expect(value).toBe(4);
  await type(box, "0");
  expect(value).toBe(0);
});
it("links to the limits kept on the other apps", async () => {
  const box = await draw("guests", OwnLimitLinks);
  expect(box.querySelector("a")?.getAttribute("href")).toBe("/admin/collections/photo-galleries/g1");
});

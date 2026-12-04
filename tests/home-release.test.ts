import { describe, expect, it } from "vitest";
import type { Payload } from "payload";
import { HOME_LAYOUT } from "../lib/content/homepage";
import { planHomeForCategories } from "../lib/content/categoriesRelease";
import { APPS_FIRST_NAV, NEW_HUB_HEADING, OLD_HUB_HEADING, planHomeLayout, planHomeRelease } from "../lib/content/homeRelease";

describe("home release", () => {
  it("shows the app screens, puts apps first and stops repeating the hero heading", () => {
    const { layout, changes } = planHomeLayout([
      { blockType: "hero", heading: "Life's big projects,", primaryLabel: "Explore our products" },
      { blockType: "productHub", heading: OLD_HUB_HEADING, text: "Four areas, one simple way of working. Pick where to start." },
    ]);
    expect(layout[0]).toMatchObject({ showcase: true, primaryLabel: "Explore our apps" });
    expect(layout[1]).toMatchObject({ heading: NEW_HUB_HEADING, text: "Four areas, one simple way of working." });
    expect(changes).toHaveLength(3);
  });

  it("turns the original homepage into the apps-first one, release after release", () => {
    const { layout } = planHomeLayout(planHomeForCategories(HOME_LAYOUT).layout);
    expect(layout.find((b) => b.blockType === "hero")).toMatchObject({ showcase: true, primaryLabel: "Explore our apps", primaryUrl: "/#explore", secondaryLabel: "Shop templates" });
    const hub = layout.find((b) => b.blockType === "productHub")!;
    expect(hub.heading).toBe(NEW_HUB_HEADING);
    expect(hub.text).not.toMatch(/Pick where to start/);
  });

  it("keeps a hero image and wording changed in the admin", () => {
    const { changes } = planHomeLayout([
      { blockType: "hero", image: "img1", primaryLabel: "Start here" },
      { blockType: "productHub", heading: "Our apps" },
    ]);
    expect(changes).toEqual([]);
  });

  it("changes the menu button only while it still says Shop templates", async () => {
    const writes: unknown[] = [];
    const site = (navCta: unknown) =>
      ({
        find: async () => ({ docs: [] }),
        findGlobal: async () => ({ navCta }),
        updateGlobal: async ({ data }: { data: unknown }) => { writes.push(data); return {}; },
      }) as unknown as Payload;
    await (await planHomeRelease(site({ label: "Shop templates", url: "/#products" }))).apply();
    expect(writes).toEqual([{ navCta: APPS_FIRST_NAV }]);
    expect((await planHomeRelease(site({ label: "Buy now", url: "/shop" }))).changes).toEqual([]);
  });
});

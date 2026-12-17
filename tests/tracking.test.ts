import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { SHOP_CATEGORIES, TRACKED, trackingScript } from "../lib/tracking";

const SRC = readFileSync(new URL("../public/pt-track.js", import.meta.url), "utf8");

type Call = unknown[];

/** Runs public/pt-track.js in a tiny fake browser and records every fbq() call. */
async function runTracker(opts: { pixel: string | null; dataset?: Record<string, string>; early?: Call[]; consent?: "yes" | "no" | null; gpc?: boolean }) {
  const calls: Call[] = [];
  const listeners: Record<string, ((e: unknown) => void)[]> = {};
  const store = new Map<string, string>();
  // The visitor's cookie choice; the existing tests run as a visitor who tapped "Allow".
  const local = new Map<string, string>();
  const consent = opts.consent === undefined ? "yes" : opts.consent;
  if (consent) local.set("pt_consent", consent);
  let fetched = 0;
  let reloaded = 0;
  type Banner = { innerHTML: string; removed: boolean; click?: (e: unknown) => void };
  const banners: Banner[] = [];
  const window: Record<string, unknown> = {};
  const document = {
    currentScript: { dataset: opts.dataset ?? {} },
    querySelector: () => null,
    createElement: () => {
      const b: Banner & Record<string, unknown> = {
        innerHTML: "",
        removed: false,
        style: {},
        setAttribute: () => undefined,
        addEventListener: (_t: string, fn: (e: unknown) => void) => (b.click = fn),
        remove: () => (b.removed = true),
      };
      return b;
    },
    body: { appendChild: (b: Banner) => banners.push(b) },
    getElementsByTagName: () => [{ parentNode: { insertBefore: () => undefined } }],
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      (listeners[type] ??= []).push(fn);
    },
  };
  if (opts.early) window.ptq = opts.early;
  // A stand-in for Meta's fbq: records calls instead of loading Meta's script.
  window.fbq = (...args: unknown[]) => calls.push(args);
  const ctx = vm.createContext({
    window,
    document,
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    localStorage: { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => local.set(k, v) },
    navigator: { globalPrivacyControl: opts.gpc ?? false },
    location: { reload: () => reloaded++ },
    fetch: async () => {
      fetched++;
      return { ok: true, json: async () => ({ id: opts.pixel }) };
    },
    Object,
    Array,
    Proxy,
    Reflect,
    WeakSet,
    Number,
    String,
    console,
  });
  // Browser globals are properties of window.
  Object.setPrototypeOf(window, ctx);
  vm.runInContext(`with (window) { ${SRC} }`, ctx);
  await new Promise((r) => setTimeout(r, 10));
  /** Taps "Allow" ("yes") or "No thanks" ("no") on the open banner. */
  const choose = (c: "yes" | "no") => banners.at(-1)?.click?.({ target: { closest: () => ({ getAttribute: () => c }) } });
  return {
    calls,
    window,
    banners,
    local,
    choose,
    fetched: () => fetched,
    reloaded: () => reloaded,
    click: (href: string) => listeners.click?.forEach((fn) => fn({ target: { closest: () => ({ getAttribute: () => href }) } })),
  };
}

const product = { content_ids: ["planner"], content_name: "Online Wedding Planner", content_category: "weddings", content_type: "product" };

describe("one Pixel for every app page", () => {
  it("labels every event with the product, so each product gets its own custom conversion", async () => {
    const t = await runTracker({ pixel: "1384790833822166", dataset: { id: "planner", name: "Online Wedding Planner", category: "weddings" } });
    expect(t.calls[0]).toEqual(["init", "1384790833822166"]);
    expect(t.calls[1]).toEqual(["track", "PageView"]);
    expect(t.calls[2]).toEqual(["track", "ViewContent", product, undefined]);
    (t.window.ptTrack as (e: string, p?: object) => void)("StartTrial", { value: 0, currency: "INR" });
    expect(t.calls.at(-1)).toEqual(["track", "StartTrial", { ...product, value: 0, currency: "INR" }, undefined]);
  });

  it("sends calls made before it loaded, and non-standard events as custom events", async () => {
    const t = await runTracker({ pixel: "1", dataset: { id: "planner", name: "Online Wedding Planner", category: "weddings", view: "off" }, early: [["Lead", {}], ["InviteOpen"]] });
    expect(t.calls.map((c) => c.slice(0, 2))).toEqual([["init", "1"], ["track", "PageView"], ["track", "Lead"], ["trackCustom", "InviteOpen"]]);
  });

  it("reports WhatsApp taps as Contact", async () => {
    const t = await runTracker({ pixel: "1", dataset: { id: "hostbook", name: "HostBook", category: "hospitality", view: "off" } });
    t.click("https://wa.me/918437512120?text=Hi");
    t.click("/hostbook/app");
    expect(t.calls.filter((c) => c[1] === "Contact")).toHaveLength(1);
  });

  it("reports the Razorpay window as InitiateCheckout and a paid order as Purchase, with its value", async () => {
    const t = await runTracker({ pixel: "1", dataset: { id: "planner", name: "Online Wedding Planner", category: "weddings", view: "off" } });
    let paid = false;
    // What Razorpay's checkout.js does: defines window.Razorpay.
    t.window.Razorpay = function (this: Record<string, unknown>, o: { handler: () => void }) {
      this.open = () => o.handler();
    };
    const R = t.window.Razorpay as new (o: object) => { open: () => void };
    new R({ amount: 299900, currency: "INR", order_id: "order_X", handler: () => (paid = true) }).open();
    expect(paid).toBe(true);
    const money = { ...product, value: 2999, currency: "INR" };
    expect(t.calls.filter((c) => c[0] === "track").slice(-2)).toEqual([
      ["track", "InitiateCheckout", money, { eventID: "checkout-order_X" }],
      ["track", "Purchase", money, { eventID: "purchase-order_X" }],
    ]);
  });

  it("adds the ad headline version to every event, and remembers it for the visit", async () => {
    const t = await runTracker({ pixel: "1", dataset: { id: "photos", name: "Wedding Photo Sharing", category: "weddings", variants: "main,guests,qr" } });
    expect(t.calls[2]).toEqual(["track", "ViewContent", { content_ids: ["photos"], content_name: "Wedding Photo Sharing", content_category: "weddings", content_type: "product", ad_variant: "main" }, undefined]);
  });
  it("does nothing at all when no Pixel ID is set in the admin", async () => {
    const t = await runTracker({ pixel: null, dataset: { id: "crm", name: "LeadFlow CRM", category: "business" } });
    (t.window.ptTrack as (e: string) => void)("CompleteRegistration");
    expect(t.calls).toEqual([]);
  });
});

describe("product labels", () => {
  it("gives every app and both CRM products a category", () => {
    expect(Object.keys(TRACKED)).toEqual(["planner", "invites", "photos", "workout", "hostbook", "stays", "crm", "crm-real-estate"]);
    for (const p of Object.values(TRACKED)) expect(["weddings", "self-improvement", "business", "hospitality"]).toContain(p.category);
    expect(SHOP_CATEGORIES).toEqual({ wedding_planner_sheet: "weddings", workout_challenge: "self-improvement", workout_challange: "self-improvement" });
  });
  it("writes the script tag for plain-HTML pages", () => {
    expect(trackingScript("invites")).toBe('<script src="/pt-track.js" data-id="invites" data-name="Wedding Invite Maker" data-category="weddings" data-variants="main,rsvp,save,cost,family" defer></script>');
    expect(trackingScript("photos", { view: false })).toContain('data-view="off"');
    expect(trackingScript("nope")).toBe("");
  });
});

describe("cookie consent", () => {
  const planner = { id: "planner", name: "Online Wedding Planner", category: "weddings" };

  it("loads nothing until the visitor answers, then sends what waited once they allow it", async () => {
    const t = await runTracker({ pixel: "1", dataset: planner, consent: null });
    expect(t.calls).toEqual([]);
    expect(t.banners).toHaveLength(1);
    expect(t.banners[0].innerHTML).toContain("/privacy");
    (t.window.ptTrack as (e: string) => void)("StartTrial");
    expect(t.calls).toEqual([]);
    t.choose("yes");
    expect(t.calls.map((c) => c.slice(0, 2))).toEqual([["init", "1"], ["track", "PageView"], ["track", "ViewContent"], ["track", "StartTrial"]]);
    expect(t.local.get("pt_consent")).toBe("yes");
    expect(t.banners[0].removed).toBe(true);
  });

  it("sends nothing, now or later, when the visitor says no", async () => {
    const t = await runTracker({ pixel: "1", dataset: planner, consent: null });
    (t.window.ptTrack as (e: string) => void)("Lead");
    t.choose("no");
    (t.window.ptTrack as (e: string) => void)("StartTrial");
    t.click("https://wa.me/918437512120");
    expect(t.calls).toEqual([]);
    expect(t.local.get("pt_consent")).toBe("no");
  });

  it("remembers an earlier no without asking again", async () => {
    const t = await runTracker({ pixel: "1", dataset: planner, consent: "no" });
    expect(t.banners).toHaveLength(0);
    expect(t.calls).toEqual([]);
  });

  it("treats Global Privacy Control as no", async () => {
    const t = await runTracker({ pixel: "1", dataset: planner, consent: null, gpc: true });
    expect(t.banners).toHaveLength(0);
    expect(t.calls).toEqual([]);
  });

  it("lets a visitor change their mind from the Cookie choices link", async () => {
    const t = await runTracker({ pixel: "1", dataset: planner, consent: "no" });
    (t.window.ptConsent as { show: () => void }).show();
    t.choose("yes");
    expect(t.calls[0]).toEqual(["init", "1"]);
    (t.window.ptConsent as { show: () => void }).show();
    t.choose("no");
    expect(t.reloaded()).toBe(1);
  });

  it("shows no banner when no Pixel ID is set", async () => {
    const t = await runTracker({ pixel: null, dataset: planner, consent: null });
    expect(t.banners).toHaveLength(0);
  });

  it("takes the shop's Pixel ID from data-pixel without asking the server", async () => {
    const t = await runTracker({ pixel: null, dataset: { pixel: "42", view: "off" } });
    expect(t.fetched()).toBe(0);
    expect(t.calls.slice(0, 2)).toEqual([["init", "42"], ["track", "PageView"]]);
  });
});

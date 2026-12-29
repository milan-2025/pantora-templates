import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only", () => ({}));
process.env.CLOUDINARY_URL = "cloudinary://key:secret@democloud";
process.env.NEXT_PUBLIC_SITE_URL = "https://pandoratemplates.com/";

type Doc = Record<string, unknown> & { id: string; slug: string };
let docs: Doc[] = [];
const payload = {
  find: async ({ where }: { where: Record<string, { equals?: string; like?: string }> & { or?: Record<string, { equals?: string; like?: string }>[] } }) => {
    const ors = where.or ?? [where];
    const hit = (v: unknown, c: { equals?: string; like?: string }) => (c.like !== undefined ? String(v ?? "").includes(c.like) : Array.isArray(v) ? (v as string[]).includes(c.equals!) : v === c.equals);
    return { docs: docs.filter((d) => ors.some((w) => Object.entries(w).every(([k, c]) => hit(d[k], c)))) };
  },
  create: async ({ data }: { data: Doc }) => {
    const doc = { ...data, id: String(docs.length + 1) };
    docs.push(doc);
    return doc;
  },
};
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => payload }));
vi.mock("@/lib/shaadi/page", () => ({ studioResponse: (t: string) => new Response(`STUDIO:${t}`, { status: 200 }) }));

import { ARCADE_THEMES, BESPOKE_THEMES, isBespokeTheme, scriptJson, themeHtml } from "@/lib/shaadi/themes";
import { cleanState } from "@/lib/invites";
import { inviteResponse } from "@/lib/shaadi/invitePage";
import { CHHATRI_INVITE_SLUG, CHHATRI_INVITE_STATE, planChhatriInviteRelease } from "@/lib/content/chhatriInviteRelease";

const head = { title: "Akshita & Pranshu are getting married", description: "Monday · Tap", image: "https://x/og.jpg", url: "https://x/i/a" };
const later = new Date(Date.now() + 86_400_000 * 300).toISOString();
const liveInvite = (state: Record<string, unknown>, extra: Partial<Doc> = {}): Doc => ({
  id: "1", slug: "akshita-weds-pranshu", paymentStatus: "paid", plan: "premium", expiresAt: later, state, published: state, ...extra,
});
const inlined = (html: string) => JSON.parse(/window\.__INVITE__=(.*?);<\/script>/.exec(html)![1]);

describe("bespoke theme pages", () => {
  it("knows its themes", () => {
    expect(isBespokeTheme("chhatri")).toBe(true);
    expect(isBespokeTheme("rajwada")).toBe(false);
    expect(isBespokeTheme("constructor")).toBe(false);
  });

  it("fills in the head and asset paths, and leaves no client details in the template", () => {
    const html = themeHtml("chhatri", head);
    expect(html).toContain("<title>Akshita &amp; Pranshu are getting married</title>");
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).toContain('data-img="/invite-themes/chhatri/02-ganesha"');
    expect(html).not.toContain("__A__");
    expect(html).not.toContain("<!--PT:HEAD-->");
    expect(html).not.toContain("window.__INVITE__=");
    // The template is generic: every name and number comes from the invite.
    for (const s of ["Akshita", "Pranshu", "Gupta", "98108"]) expect(BESPOKE_THEMES.chhatri).not.toContain(s);
  });

  it("every image the template asks for is shipped", () => {
    const html = themeHtml("chhatri", head);
    const files = new Set([...html.matchAll(/\/invite-themes\/chhatri\/([\w-]+(?:\.\w+)?)/g)].map((m) => m[1]));
    files.add("engage.webp").add("haldi.webp").add("chaakbhaat.webp").add("mehndi.webp").add("gauripooja.webp").add("wedding.webp");
    for (const f of files) {
      const name = f.includes(".") ? f : `${f}.webp`;
      expect(() => readFileSync(`public/invite-themes/chhatri/${name}`), name).not.toThrow();
    }
  });

  it("inlines the invite safely", () => {
    const html = themeHtml("chhatri", head, { state: { b: "</script><script>alert(1)</script>" }, guest: null, slug: "x", live: true });
    expect(html).not.toContain("</script><script>alert(1)");
    expect(inlined(html).state.b).toBe("</script><script>alert(1)</script>");
    expect(scriptJson("a b<!--")).toBe('"a\\u2028b\\u003c!--"');
  });

  it("sends RSVPs to the invite's RSVP endpoint (which feeds the wedding planner)", () => {
    expect(BESPOKE_THEMES.chhatri).toContain('fetch("/api/shaadi/rsvp/" + encodeURIComponent(INV.slug)');
  });

  it("Jalrang, Roshni and Safar draw everything in the page and are offered in the invite maker", async () => {
    const { STUDIO_HTML } = await import("@/lib/shaadi/studioHtml");
    for (const name of ["jalrang", "roshni", "safar"] as const) {
      expect(isBespokeTheme(name)).toBe(true);
      const html = themeHtml(name, head);
      expect(html).toContain("<title>Akshita &amp; Pranshu are getting married</title>");
      // No image files to ship or go missing: the artwork is SVG and CSS in the page.
      expect(html).not.toContain("/invite-themes/");
      expect(html).not.toContain("__A__");
      expect(html).not.toContain("<!--PT:HEAD-->");
      expect(html).not.toContain("window.__INVITE__=");
      expect(BESPOKE_THEMES[name]).toContain('fetch("/api/shaadi/rsvp/" + encodeURIComponent(INV.slug)');
      // the editor's live preview handshake
      for (const msg of ["pt-theme-ready", "pt-theme-state", "pt-theme-booted", "pt-theme-scroll", "pt-theme-opened"]) expect(BESPOKE_THEMES[name]).toContain(msg);
      expect(STUDIO_HTML).toContain(`<option value="${name}">`);
      expect(STUDIO_HTML).toMatch(new RegExp(`var BSP=\\{[^}]*\\b${name}:1`));
    }
  });
});

describe.each(ARCADE_THEMES)("%s: a game, a reel and an invitation from one invite", (theme) => {
  type Stop = { name: string; place: string; day: string; time: string; venue: string };
  type Sim = { step: () => void; start: () => void; tap: (dir?: number) => void; done: boolean; n: number; found: boolean[]; phase: string; level: number };
  type Kit = {
    khelArt: (make: () => unknown) => { placeOf: (name: string, i?: number) => string };
    khelSim: (o: object) => Sim;
    khelReelLength: (D: object) => { steps: number; sounds: { t: number; name: string }[]; sim: Sim };
  };
  const src = ["art.js", "engine.js", `game-${theme}.js`].map((f) => readFileSync(`lib/shaadi/themes/arcade/${f}`, "utf8"));
  const K = new Function(`${src.join("\n")};return { khelArt, khelSim, khelReelLength };`)() as Kit;
  const { placeOf } = K.khelArt(() => ({}));
  const data = (names: string[], pieces = ["20", "FEB", "2028"]) => {
    const stops: Stop[] = names.map((name, i) => ({ name, place: placeOf(name, i), day: "", time: "", venue: "" }));
    return { bride: "Asha", groom: "Dev", town: "Jodhpur", pieces, stops, pages: stops.slice(-1) };
  };
  const MIXES = [
    ["Wedding"], ["Roka", "Wedding"], ["Haldi", "Mehendi", "Wedding"], ["Haldi", "Mehendi", "Sangeet", "Wedding"], ["Mehendi", "Mehendi", "Mehendi"],
    ["Ganesh Puja", "Haldi", "Mehendi", "Cocktail", "Sangeet", "Wedding"], ["Roka", "Tilak", "Haldi", "Mehendi", "Sangeet", "Engagement", "Cocktail", "Baraat", "Brunch", "Wedding"],
  ];

  it("is offered in the invite maker, with its scripts in the page and its lettering shipped", async () => {
    const { STUDIO_HTML } = await import("@/lib/shaadi/studioHtml");
    expect(STUDIO_HTML).toContain(`<option value="${theme}">`);
    expect(STUDIO_HTML).toMatch(new RegExp(`var BSP=\\{[^}]*\\b${theme}:1`));
    expect(STUDIO_HTML).toMatch(new RegExp(`\\bARC=\\{[^}]*\\b${theme}:1`));
    expect(STUDIO_HTML).toContain(`\n${theme}:["`); // its box in the form
    const html = themeHtml(theme, head);
    expect(html).not.toMatch(/\/\*(INCLUDE|GAME)/);
    for (const s of src) expect(html).toContain(s); // `npm run build-studio` was run after the last edit
    for (const msg of ["pt-theme-ready", "pt-theme-state", "pt-theme-booted", "pt-theme-scroll", "pt-theme-opened"]) expect(html).toContain(msg);
    const files = [...html.matchAll(/\/(?:invite-themes\/arcade|vendor)\/[\w.-]+/g)].map((m) => m[0]);
    expect(files.length).toBeGreaterThan(3);
    for (const f of files) expect(() => readFileSync(`public${f}`), f).not.toThrow();
  });

  it("knows each event's world, in English and Hindi", () => {
    expect(["Haldi", "Mehndi ki raat", "Sangeet", "Reception", "Ganesh Puja", "Wedding Ceremony", "मेहंदी", "शुभ विवाह"].map((n) => placeOf(n))).toEqual(["haldi", "mehendi", "sangeet", "party", "sacred", "wedding", "mehendi", "wedding"]);
  });

  for (const names of MIXES) {
    it(`the reel and the game reach the end and reveal the whole date (${names.length}: ${names[0]}…)`, () => {
      const reel = K.khelReelLength(data(names));
      expect(reel.sim.done).toBe(true);
      expect(reel.sim.found).toEqual([true, true, true]);
      expect(reel.sim.level).toBe(names.length - 1); // every event had its turn
      expect(reel.sounds.some((s) => s.name === "oops")).toBe(false); // the autopilot never stumbles
      expect(reel.steps / 60).toBeGreaterThan(16);
      expect(K.khelReelLength(data(names)).steps).toBe(reel.steps); // the same every time
      if (names.length <= 6) expect(reel.steps / 60).toBeLessThan(45);

      const game = K.khelSim({ D: data(names), mode: "game", auto: true });
      game.start();
      while (!game.done && game.n < 60 * 240) game.step();
      expect(game.done).toBe(true);
      expect(game.found).toEqual([true, true, true]);
      expect(game.level).toBe(names.length - 1);
    });
  }

  it("nobody gets stuck: tapping without looking still reaches the wedding and the whole date", () => {
    for (const every of [23, 41, 67]) {
      const game = K.khelSim({ D: data(["Haldi", "Mehendi", "Sangeet", "Wedding"]), mode: "game" });
      game.start();
      while (!game.done && game.n < 60 * 600) {
        if (game.n % every === 0) game.tap(game.n % 2 ? 1 : -1);
        game.step();
      }
      expect(game.done, `a tap every ${every} steps`).toBe(true);
      expect(game.found).toEqual([true, true, true]);
    }
  });

  it("works before a date is chosen", () => {
    expect(K.khelReelLength(data(["Haldi", "Wedding"], [])).sim.done).toBe(true);
  });
});

describe("every bespoke theme works with the wedding planner", () => {
  // The rules a new theme page must keep, so guest links and RSVPs work for every invite and planner by default.
  for (const name of Object.keys(BESPOKE_THEMES) as (keyof typeof BESPOKE_THEMES)[]) {
    it(`${name}: draws events only from the invite it is given, and posts replies with the guest's link and functions`, () => {
      const html = themeHtml(name, head);
      expect(html).toContain("/api/shaadi/rsvp/"); // replies are saved (and reach a connected planner)
      expect(html).toMatch(/guest:\s*s\(INV\.gs\)/); // the family behind a personal link
      expect(html).toMatch(/events:\s*att === "yes" \? functions\(\) : ""/); // the functions shown, or none when declining
      expect(html).toMatch(/INV\.live && INV\.slug/); // never from previews
      expect(html).toContain("ST.ev"); // events come from the (already filtered) invite state
      expect(html).toMatch(/INV\.guest && !CONFIG\.events\.length/); // no reply form for a guest invited to none
    });
  }
  it("a guest's page gets only that guest's functions", async () => {
    const { publicView } = await import("@/lib/invites");
    const st = { ...CHHATRI_INVITE_STATE, ev: CHHATRI_INVITE_STATE.ev.map((e, i) => ({ ...e, pk: `f${i}` })), gu: [{ n: "Arun", p: "", g: "Friend", e: ["f5"] }, { n: "Amit", p: "", g: "Family", e: [] }] };
    for (const name of Object.keys(BESPOKE_THEMES) as (keyof typeof BESPOKE_THEMES)[]) {
      const arun = publicView(st as never, "arun");
      const html = themeHtml(name, head, { slug: "x", live: true, state: arun.state, guest: arun.guest, gs: "arun" } as never);
      expect(html).toContain("Wedding Ceremony");
      expect(html).not.toContain("Gauri Pooja");
      expect(html).not.toContain("Chaak Bhaat");
      expect(publicView(st as never, "amit").state.ev).toEqual([]);
    }
  });
});

describe("guest pages", () => {
  beforeEach(() => {
    docs = [];
  });
  const open = (path: string) => inviteResponse(new Request(`https://pandoratemplates.com${path}`), path.split("/")[2]);

  it("a live Chhatri invite gets its own page, without the guest list or phone numbers", async () => {
    docs = [liveInvite({ ...CHHATRI_INVITE_STATE, gu: [{ n: "Sharma family", p: "919999988888", g: "Family" }] })];
    const res = await open("/i/akshita-weds-pranshu");
    const html = await res.text();
    expect(res.headers.get("content-security-policy")).toBe("frame-ancestors 'self'");
    expect(html).toContain("<title>Akshita &amp; Pranshu are getting married</title>");
    expect(html).toContain('content="https://pandoratemplates.com/i/akshita-weds-pranshu"');
    const inv = inlined(html);
    expect(inv).toMatchObject({ slug: "akshita-weds-pranshu", live: true, plan: "premium", guest: null, gs: "" });
    expect(inv.state.th).toBe("chhatri");
    expect(inv.state.gu).toBeUndefined();
    expect(html).not.toContain("919999988888");
    expect(inv.state.ev).toHaveLength(6);
  });

  it("a guest's personal link greets them and sends their link with the RSVP", async () => {
    docs = [liveInvite({ ...CHHATRI_INVITE_STATE, gu: [{ n: "Sharma family", p: "919999988888", g: "Family" }] })];
    const inv = inlined(await (await open("/i/akshita-weds-pranshu/sharma-family")).text());
    expect(inv.guest).toEqual({ n: "Sharma family", g: "Family" });
    expect(inv.gs).toBe("sharma-family");
  });

  it("drafts, other themes and the editor stay on the invite maker", async () => {
    docs = [liveInvite(CHHATRI_INVITE_STATE, { paymentStatus: "created" })];
    expect(await (await open("/i/akshita-weds-pranshu")).text()).toMatch(/^STUDIO:/);
    docs = [liveInvite({ ...CHHATRI_INVITE_STATE, th: "rajwada" })];
    expect(await (await open("/i/akshita-weds-pranshu")).text()).toMatch(/^STUDIO:Akshita & Pranshu/);
    docs = [liveInvite(CHHATRI_INVITE_STATE)];
    expect(await (await open("/i/akshita-weds-pranshu/edit")).text()).toBe("STUDIO:Edit your invite · Pandora Templates");
  });

  it("guests see the saved version, not the draft", async () => {
    docs = [liveInvite({ ...CHHATRI_INVITE_STATE, b: "Draft name" }, { published: CHHATRI_INVITE_STATE })];
    expect(inlined(await (await open("/i/akshita-weds-pranshu")).text()).state.b).toBe("Akshita");
  });
});

describe("theme fields in the saved design", () => {
  it("keeps a monogram we host or the couple uploaded, and nothing else", () => {
    expect(cleanState({ mono: "/invite-themes/chhatri/clients/akshita-pranshu-monogram.webp" })!.mono).toBeDefined();
    expect(cleanState({ mono: "https://res.cloudinary.com/democloud/image/upload/v1/m.png" })!.mono).toBeDefined();
    expect(cleanState({ mono: "https://evil.example/x.png" })!.mono).toBeUndefined();
    expect(cleanState({ mono: "/invite-themes/../../etc/passwd.png" })!.mono).toBeUndefined();
    expect(cleanState({ mono: "javascript:alert(1)" })!.mono).toBeUndefined();
  });
  it("limits the contacts and closing line", () => {
    const st = cleanState({ cx: "a".repeat(5000), cl: "b".repeat(500) })!;
    expect(String(st.cx)).toHaveLength(1200);
    expect(String(st.cl)).toHaveLength(300);
  });
});

describe("Akshita & Pranshu's invite (content release)", () => {
  beforeEach(() => {
    docs = [];
  });
  it("is already a clean design: saving it in the editor changes nothing", () => {
    expect(cleanState(CHHATRI_INVITE_STATE)).toEqual(CHHATRI_INVITE_STATE);
  });
  it("is made once, as a draft in the Chhatri theme", async () => {
    const plan = await planChhatriInviteRelease(payload as never);
    expect(plan.changes).toHaveLength(1);
    expect(await plan.apply()).toEqual({ done: [`Invite /i/${CHHATRI_INVITE_SLUG}`], failed: [] });
    expect(docs[0]).toMatchObject({ slug: CHHATRI_INVITE_SLUG, names: "Akshita & Pranshu", paymentStatus: "created", state: { th: "chhatri", b: "Akshita", g: "Pranshu" } });
    expect(String(docs[0].editToken)).toMatch(/^[0-9a-f]{32}$/);
    const again = await planChhatriInviteRelease(payload as never);
    expect(again.changes).toEqual([]);
    expect((await again.apply()).done).toEqual([]);
    expect(docs).toHaveLength(1);
  });
  it("takes the next free link when the first is someone else's, and is still made only once", async () => {
    docs = [{ id: "x", slug: "akshita-weds-pranshu", state: { th: "royal", b: "Akshita" } }, { id: "y", slug: "other", previousSlugs: ["pranshu-weds-akshita"] }];
    const plan = await planChhatriInviteRelease(payload as never);
    expect(await plan.apply()).toEqual({ done: ["Invite /i/akshita-pranshu"], failed: [] });
    expect(docs[2]).toMatchObject({ slug: "akshita-pranshu", state: { th: "chhatri" } });
    expect(String(docs[2].manualNote)).toContain("Chhatri theme");
    docs[2].slug = "akshita-and-pranshu"; // the client renamed it in the editor
    const again = await planChhatriInviteRelease(payload as never);
    expect(again.changes).toEqual([]);
    expect(again.notes[0]).toContain("/i/akshita-and-pranshu");
    expect(docs).toHaveLength(3);
  });
  it("makes nothing when the invite was already made by hand at one of its links", async () => {
    docs = [{ id: "x", slug: "akshita-weds-pranshu", state: { th: "royal", b: "Akshita" } }, { id: "y", slug: "akshita-pranshu", state: { ...CHHATRI_INVITE_STATE } }];
    const plan = await planChhatriInviteRelease(payload as never);
    expect(plan.changes).toEqual([]);
    expect(plan.notes[0]).toContain("/i/akshita-pranshu");
  });
  it("makes nothing when every link is taken", async () => {
    docs = ["akshita-weds-pranshu", "akshita-pranshu", "pranshu-weds-akshita"].map((slug, i) => ({ id: String(i), slug }));
    const plan = await planChhatriInviteRelease(payload as never);
    expect(plan.changes).toEqual([]);
    expect(plan.notes[0]).toContain("all taken");
  });
  it("its monogram is shipped", () => {
    expect(() => readFileSync(`public${CHHATRI_INVITE_STATE.mono}`)).not.toThrow();
  });
});

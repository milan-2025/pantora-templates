import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { studioResponse } from "../lib/shaadi/page";
import { inviteBlurb } from "../lib/invites";
import { inviteGuestsFrom, seedState } from "../lib/invitePlannerCore";
import { STUDIO_HTML } from "../lib/shaadi/studioHtml";

describe("guest invite page (end-to-end test fixes)", () => {
  it("puts the invite in the page itself, safely, so nothing renders from the sample couple", async () => {
    const view = { state: { b: "Sample", g: "Test", story: "</script><script>alert(1)</script> " }, guest: null, plan: "premium" };
    const html = await studioResponse("Sample & Test are getting married", "/i/sample-test", true, {}, { inline: view }).text();
    const m = html.match(/<script>var PUB0=(.*?)<\/script><\/head>/);
    expect(m).toBeTruthy();
    expect(m![1]).not.toContain("</script>");
    expect(m![1]).not.toContain(" ");
    expect(JSON.parse(m![1])).toEqual(view);
    // The editor (not a guest page) never gets it.
    expect(await studioResponse("Edit", "/i/sample-test/edit", false, {}, { inline: view }).text()).not.toContain("PUB0=");
  });

  it("link preview: date and the main venue (the guest's own functions)", () => {
    expect(inviteBlurb({ date: "2027-02-21T19:00", ev: [{ n: "Haldi", v: "Home" }, { n: "Wedding Ceremony", v: "Rambagh Palace, Jaipur" }] }))
      .toBe("Sunday, 21 February 2027 · Rambagh Palace, Jaipur · Tap to open your invitation");
    expect(inviteBlurb({ ev: [{ n: "Sangeet", d: "2027-02-20T19:00", v: "Lawn" }] })).toBe("Saturday, 20 February 2027 · Lawn · Tap to open your invitation");
    expect(inviteBlurb({})).toBeNull();
  });

  it("an invite made from the planner has no sample families, parents, story, timeline or photos", () => {
    const st = seedState({ settings: { bride: "Sample", groom: "Test" } }) as Record<string, unknown>;
    expect(st).toMatchObject({ fam: "", story: "", hs: [], js: [], ph: [] });
  });

  it("families the planner marks as sent are sent in the invite's send list too", () => {
    const ps = { guests: [{ id: "1", name: "A", group: "Kapoor family", invited: "Yes" }, { id: "2", name: "B", group: "Mehta family" }] };
    const { gu } = inviteGuestsFrom(ps, [{ n: "Mehta family", p: "", g: "", s: 77 }]);
    expect(gu.map((g) => [g.n, g.s])).toEqual([["Kapoor family", 1], ["Mehta family", 77]]);
  });

  it("the studio leaves out empty sections, posts RSVPs without a WhatsApp number, and hides the edit dot from guests", () => {
    expect(STUDIO_HTML).toContain("function noDemo(");
    expect(STUDIO_HTML).toContain("if(secEmpty(o.k))return;");
    expect(STUDIO_HTML).not.toContain('"https://wa.me/"+(S.wa||"")');
    expect(STUDIO_HTML).not.toContain("paid add-on");
    expect(STUDIO_HTML).toContain('if(GM&&keys()[decodeURIComponent(GM[1])])');
    // Before the guest opens the invite: no empty photos, no RSVP form for a family with no functions.
    expect(STUDIO_HTML).toContain("GPAGE=!!(window.PUB0&&PUB0.state)");
    // Editor: a sparse saved version (made by the planner) is compared as the editor holds it, and the preview card names the venue.
    expect(STUDIO_HTML).toContain("function pubKey(");
    expect(STUDIO_HTML).toContain("esc(ogBlurb())");
  });
});

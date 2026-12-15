/**
 * Content release "2026-12-chhatri-invite-akshita-pranshu" (runs once on the live site, see autoPublish.ts).
 * Makes Akshita & Pranshu's wedding invite in the new Chhatri theme (lib/shaadi/themes), with every detail from
 * the card they brought us, as a draft: Admin → Wedding invites → "Akshita & Pranshu" has its Preview and Edit links.
 *
 * It goes live the usual ways: they buy the Shaadi pack / Planner + Invite in the wedding planner after connecting
 * this invite there (planner → Invite → "I already made an invite", paste the Edit link), or an admin marks it
 * Paid. Once connected, every RSVP lands in the planner's guest list.
 *
 * Kept free of lib/invites (server-only), so the Payload CLI can load it.
 */
import { randomBytes } from "crypto";
import type { Payload } from "payload";
import type { ApplyResult, ContentPlan } from "./publish";

export const CHHATRI_INVITE_RELEASE_ID = "2026-12-chhatri-invite-akshita-pranshu";
/**
 * Second run of the same plan. On the live site the first one found /i/akshita-weds-pranshu already taken by
 * another draft and made nothing; this one uses the first free link of CHHATRI_INVITE_SLUGS.
 */
export const CHHATRI_INVITE_RETRY_RELEASE_ID = "2026-12-chhatri-invite-akshita-pranshu-retry";
/** The links to try, in order (current or old links of any invite count as taken). */
export const CHHATRI_INVITE_SLUGS = ["akshita-weds-pranshu", "akshita-pranshu", "pranshu-weds-akshita"];
export const CHHATRI_INVITE_SLUG = CHHATRI_INVITE_SLUGS[0];
const MARK = "Made for the client from their own card design (Chhatri theme).";

const RADISSON = "Distt, CK II, Sector 14, Kaushambi, Ghaziabad, Uttar Pradesh 201010";
const RADISSON_MAP = "https://www.google.com/maps/search/?api=1&query=Radisson+Blu+Towers+Kaushambi+Ghaziabad+201010";
const VEDANTA = "Vedanta Farms – Hall Nayaab, 27 Km Akshardham, Delhi-Hapur By Pass Road, Delhi - Meerut Expy, near AKG College, Adhyatmik Nagar, Ghaziabad, Uttar Pradesh 201015";
const VEDANTA_MAP = "https://www.google.com/maps/place/Vedanta+Farms+Ghaziabad/data=!4m2!3m1!1s0x390cf2423ce756dd:0xba4460ec3bcb99b9";

/** The invite's design, in the invite maker's own format (see S in lib/shaadi/studio.html). */
export const CHHATRI_INVITE_STATE = {
  lang: "en",
  th: "chhatri",
  c: "maroon",
  b: "Akshita",
  g: "Pranshu",
  fam: "Gupta & Saini families",
  date: "2027-01-18T20:00",
  story: "Join us as we celebrate the beginning of forever.",
  cl: "Your presence and blessings will make our celebration truly special.",
  wa: "919810889688",
  rs: true,
  mu: true,
  pk: "off",
  hs: [
    { t: "Parents of the bride", l: "Smt. Anita Gupta\nShri. Narindar Gupta" },
    { t: "Parents of the groom", l: "Smt. Mainsha Saini\nShri. Sachin Saini" },
  ],
  cx: ["Narinder Gupta, 98108 89688", "Rahul Gupta, 93101 23919", "Dharmendra Gupta, 98109 86119", "Sandeep Gupta, 98716 66278"].join("\n"),
  mono: "/invite-themes/chhatri/clients/akshita-pranshu-monogram.webp",
  evm: true,
  ev: [
    {
      n: "Engagement Ceremony",
      d: "2027-01-14T17:00",
      v: "Vione – Hall No. 02, Gate No. 7, CWG Stadium, Akshardham Rd, Commonwealth Games Village, Pandav Nagar, New Delhi, Delhi 110092",
      mp: "https://www.google.com/maps/search/?api=1&query=Vione+Hall+02+Gate+7+CWG+Stadium+Akshardham+Road+New+Delhi+110092",
      x: "",
    },
    { n: "Haldi", d: "2027-01-17T10:00", v: `Radisson Blu Towers – Hall Adhyay, ${RADISSON}`, mp: RADISSON_MAP, x: "Dress code: Yellow" },
    { n: "Chaak Bhaat", d: "2027-01-17T14:00", v: `Radisson Blu Towers – Hall Adhyay, ${RADISSON}`, mp: RADISSON_MAP, x: "Time: 2:00 PM onwards" },
    { n: "Mehendi & Sufi Night", d: "2027-01-17T20:00", v: `Radisson Blu Towers – Hall Pariney, ${RADISSON}`, mp: RADISSON_MAP, x: "Dress code: Green" },
    { n: "Gauri Pooja", d: "2027-01-18T10:00", v: `Radisson Blu Towers – Hall Utsav, ${RADISSON}`, mp: RADISSON_MAP, x: "" },
    { n: "Wedding Ceremony", d: "2027-01-18T20:00", v: VEDANTA, mp: VEDANTA_MAP, x: "" },
  ],
  ph: [],
  js: [],
  gu: [],
  grp: ["Family", "Friends"],
};

export async function planChhatriInviteRelease(payload: Payload): Promise<ContentPlan> {
  const nothing = (note: string): ContentPlan => ({ changes: [], notes: [note], apply: async () => ({ done: [], failed: [] }) });
  // Already made (by an earlier run): it carries our note, whatever its link is now.
  const ours = await payload.find({ collection: "invites", where: { manualNote: { like: MARK } }, limit: 1, depth: 0, overrideAccess: true });
  if (ours.docs.length) return nothing(`Akshita & Pranshu's Chhatri invite already exists at /i/${ours.docs[0].slug}: left as it is.`);
  let slug = "";
  for (const s of CHHATRI_INVITE_SLUGS) {
    const taken = await payload.find({ collection: "invites", where: { or: [{ slug: { equals: s } }, { previousSlugs: { equals: s } }] }, limit: 1, depth: 0, overrideAccess: true });
    const doc = taken.docs[0] as { slug?: string; state?: { th?: unknown; b?: unknown } } | undefined;
    // Made by hand already (e.g. in the editor): leave it as it is.
    if (doc?.state?.th === "chhatri" && doc.state.b === CHHATRI_INVITE_STATE.b) return nothing(`Akshita & Pranshu's Chhatri invite already exists at /i/${doc.slug}: left as it is.`);
    if (!doc && !slug) slug = s;
  }
  if (!slug) return nothing(`Links ${CHHATRI_INVITE_SLUGS.join(", ")} are all taken: Akshita & Pranshu's Chhatri invite was not made.`);

  const step = `Invite /i/${slug}`;
  return {
    changes: [`${step}: Akshita & Pranshu, Chhatri theme (draft)`],
    notes: [],
    apply: async () => {
      const result: ApplyResult = { done: [], failed: [] };
      try {
        await payload.create({
          collection: "invites",
          data: {
            slug,
            names: "Akshita & Pranshu",
            editToken: randomBytes(16).toString("hex"),
            state: CHHATRI_INVITE_STATE,
            paymentStatus: "created",
            manualNote: `${MARK} Planner + invite package.`,
          } as never,
          overrideAccess: true,
        });
        result.done.push(step);
      } catch (err) {
        result.failed.push({ step, error: err instanceof Error ? err.message : String(err) });
      }
      return result;
    },
  };
}

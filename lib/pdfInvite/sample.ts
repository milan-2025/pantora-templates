import { DEFAULT_PDF, type PdfConfig, type PdfEvent } from "./design";

/** The example wedding shown before a couple adds their own details, and on the landing page. All of it is made up. */
export function sampleInvite(now = new Date()): { b: string; g: string; date: string; ev: PdfEvent[]; pdf: PdfConfig } {
  // A Saturday about five months away, so the example never looks out of date.
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 5, 15));
  base.setUTCDate(base.getUTCDate() + ((6 - base.getUTCDay() + 7) % 7));
  const at = (days: number, time: string) => `${new Date(base.getTime() + days * 864e5).toISOString().slice(0, 10)}T${time}`;
  const home = "The Kapoor Residence :\n12 Maple Garden Lane, Rosewood";
  return {
    b: "Ananya", g: "Kabir", date: at(0, "09:30"),
    ev: [
      { n: "Mehendi", d: at(-2, "13:00"), v: home, x: "Dress Code: Light traditional\nin shades of green and blue" },
      { n: "Haldi & Chooda", d: at(-1, "10:30"), v: home, x: "Dress Code: Traditional pastels\nPlease avoid yellow", pdf: { t: "Haldi &\nChooda Ceremony" } },
      { n: "Anand Karaj", d: at(0, "09:30"), v: "Lakeside Gurdwara Sahib :\n400 Lakeshore Road, Rosewood", x: "Dress Code: Traditional and colourful\nPlease carry a head covering", pdf: { sub: "Baarat Entrance" } },
      { n: "Hindu Ceremony", d: at(0, "15:00"), v: "The Glasshouse Pavilion :\n88 Orchard Park Drive, Rosewood", x: "" },
      { n: "Reception", d: at(1, "18:00"), v: "The Grand Marquee,\n250 Harbour Street, Rosewood", x: "Dress Code: Dress your best\nWear comfortable shoes to dance!" },
    ],
    pdf: {
      ...DEFAULT_PDF,
      cover: { ...DEFAULT_PDF.cover, bp: "D/O Mrs. Meera Kapoor and\nMr. Rajan Kapoor", gp: "S/O Mrs. Harleen Singh and\nMr. Dev Singh", bg: "Mrs. Kamla and Mr. Om Kapoor\nand\nMrs. Sudha and Mr. Vinod Mehra", gg: "Mrs. Gurmeet and Mr. Balwant Singh\nand\nMrs. Jasbir and Mr. Karam Gill" },
    },
  };
}

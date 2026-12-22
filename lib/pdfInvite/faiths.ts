/**
 * The wedding of each faith: the words its cover starts with, the functions the maker offers and a made-up example.
 * Everything here can be changed or switched off by the couple. Pure data, used by the maker and the PDF alike.
 */
import type { PdfEvent } from "./design";

export const FAITH_IDS = ["sikh", "muslim", "hindu", "christian", "jain", "buddhist"] as const;
export type FaithId = (typeof FAITH_IDS)[number];
/** The parts of the cover that come with the faith. `head` is the short line under the symbol. */
export type CoverWords = { head: string; quote: string; intro: string; bless: string };

/** The words of the themes for every wedding, before the couple changes them. */
export const PLAIN_WORDS: CoverWords = {
  head: "",
  quote: "“They are not said to be husband and wife,\nwho merely sit together.\nRather, they alone are called husband and wife,\nwho have one light in two bodies”",
  intro: "We request the honour of your\npresence at the wedding of",
  bless: "With the blessings of grandparents",
};

type Example = { b: string; g: string; bp: string; gp: string; bg: string; gg: string; ev: { n: string; day: number; at: string; v: string; x?: string; pdf?: PdfEvent["pdf"] }[] };
type Faith = { name: string; words: CoverWords; events: string[]; example: Example };

/** The functions offered with one tap in the themes for every wedding. */
export const PLAIN_EVENTS = ["Engagement", "Ganesh Puja", "Mehendi", "Haldi", "Sangeet", "Cocktail Night", "Welcome Dinner", "Farewell Brunch"];

const HOME = (family: string) => `The ${family} Residence :\n12 Maple Garden Lane, Rosewood`;
const HALL = "The Grand Marquee,\n250 Harbour Street, Rosewood";
const GARDEN = "The Glasshouse Pavilion :\n88 Orchard Park Drive, Rosewood";

export const FAITHS: Record<FaithId, Faith> = {
  sikh: {
    name: "Sikh",
    words: { ...PLAIN_WORDS, head: "ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ ॥", intro: "We request the honour of your\npresence at the Anand Karaj of" },
    events: ["Kurmai (Ring Ceremony)", "Akhand Path", "Maiyan", "Mehendi", "Sangeet & Jaggo", "Anand Karaj", "Welcome Dinner", "Reception"],
    example: {
      b: "Simran", g: "Arjan", bp: "D/O Mrs. Jaspreet Kaur and\nMr. Manjit Singh Gill", gp: "S/O Mrs. Harleen Kaur and\nMr. Dev Singh Sandhu",
      bg: "Mrs. Surinder Kaur and\nMr. Balwant Singh Gill", gg: "Mrs. Gurmeet Kaur and\nMr. Karam Singh Sandhu",
      ev: [
        { n: "Akhand Path", day: -3, at: "10:00", v: HOME("Gill"), x: "Bhog and langar to follow\nPlease carry a head covering", pdf: { t: "Sri Akhand\nPath Sahib" } },
        { n: "Mehendi", day: -2, at: "16:00", v: HOME("Gill"), x: "Dress Code: Shades of green" },
        { n: "Sangeet & Jaggo", day: -1, at: "19:00", v: GARDEN, x: "Dress Code: Phulkari and bright colours" },
        { n: "Anand Karaj", day: 0, at: "09:30", v: "Lakeside Gurdwara Sahib :\n400 Lakeshore Road, Rosewood", x: "Langar to follow\nPlease carry a head covering" },
        { n: "Reception", day: 1, at: "18:30", v: HALL, x: "Dinner and dancing" },
      ],
    },
  },
  muslim: {
    name: "Muslim",
    words: {
      head: "In the name of Allah, the Most Gracious, the Most Merciful",
      quote: "“And among His signs is that He created for you\nspouses from among yourselves,\nso that you may find peace in them,\nand He has placed between you love and mercy”\nQur’an 30:21",
      intro: "Assalamu Alaikum\nWe request the honour of your\npresence at the Nikah of", bless: "With the duas of grandparents",
    },
    events: ["Mangni", "Milad", "Mayoun", "Mehndi", "Dholki", "Nikah", "Rukhsati", "Walima"],
    example: {
      b: "Ayesha", g: "Zayan", bp: "Daughter of\nMrs. Nadia and Mr. Imran Siddiqui", gp: "Son of\nMrs. Farah and Mr. Salman Khan", bg: "Mrs. Zubeida and\nMr. Yusuf Siddiqui", gg: "Mrs. Shahida and\nMr. Rashid Khan",
      ev: [
        { n: "Dholki", day: -3, at: "19:00", v: HOME("Siddiqui"), x: "An evening of songs and chai" },
        { n: "Mehndi", day: -2, at: "18:00", v: GARDEN, x: "Dress Code: Greens and yellows" },
        { n: "Nikah", day: 0, at: "17:00", v: "Noor Masjid :\n400 Lakeshore Road, Rosewood", x: "Dinner to follow\nSeparate seating for ladies and gentlemen" },
        { n: "Walima", day: 1, at: "19:00", v: HALL, x: "Dress Code: Formal", pdf: { sub: "Hosted by the Khan family" } },
      ],
    },
  },
  hindu: {
    name: "Hindu",
    words: { ...PLAIN_WORDS, head: "॥ श्री गणेशाय नमः ॥", quote: "“With these seven steps, become my friend.\nMay I be worthy of your friendship,\nand may our friendship make us one”\nFrom the Saptapadi, the seven steps" },
    events: ["Sagai", "Ganesh Puja", "Mehendi", "Haldi", "Sangeet", "Garba Night", "Wedding Ceremony", "Reception"],
    example: {
      b: "Ananya", g: "Rohan", bp: "D/O Mrs. Meera and\nMr. Rajan Sharma", gp: "S/O Mrs. Kavita and\nMr. Suresh Iyer", bg: "Mrs. Kamla and\nMr. Om Prakash Sharma", gg: "Mrs. Lakshmi and\nMr. Raghav Iyer",
      ev: [
        { n: "Ganesh Puja", day: -3, at: "10:00", v: HOME("Sharma"), x: "Prasad and lunch to follow" },
        { n: "Mehendi", day: -2, at: "15:00", v: HOME("Sharma"), x: "Dress Code: Shades of green" },
        { n: "Haldi", day: -1, at: "10:30", v: HOME("Sharma"), x: "Dress Code: Yellow" },
        { n: "Sangeet", day: -1, at: "19:00", v: HALL, x: "Come ready to dance" },
        { n: "Wedding Ceremony", day: 0, at: "10:30", v: "Shri Lakshmi Narayan Mandir :\n400 Lakeshore Road, Rosewood", x: "Lunch to follow", pdf: { t: "Shubh Vivah", sub: "Baraat arrives at 9:30 am" } },
        { n: "Reception", day: 1, at: "18:30", v: HALL, x: "Dinner and dancing" },
      ],
    },
  },
  christian: {
    name: "Christian",
    words: {
      head: "", quote: "“Love is patient and is kind…\nbears all things, believes all things,\nhopes all things, endures all things.\nLove never fails”\n1 Corinthians 13",
      intro: "Together with their families\nwe request the pleasure of your company\nat the Holy Matrimony of", bless: "With the blessings of grandparents",
    },
    events: ["Engagement", "Roce", "Bridal Shower", "Mehendi", "Rehearsal Dinner", "Holy Matrimony", "Wedding Reception", "Farewell Brunch"],
    example: {
      b: "Maria", g: "Daniel", bp: "Daughter of\nMrs. Anita and Mr. Joseph Fernandes", gp: "Son of\nMrs. Susan and Mr. Thomas Mathew", bg: "Mrs. Rose and\nMr. Anthony Fernandes", gg: "Mrs. Mary and\nMr. George Mathew",
      ev: [
        { n: "Roce", day: -2, at: "17:00", v: HOME("Fernandes"), x: "Coconut milk, songs and supper" },
        { n: "Rehearsal Dinner", day: -1, at: "19:00", v: GARDEN },
        { n: "Holy Matrimony", day: 0, at: "15:00", v: "St. Mary’s Church :\n400 Lakeshore Road, Rosewood", x: "Please be seated by 2:45 pm" },
        { n: "Wedding Reception", day: 0, at: "18:30", v: HALL, x: "Dress Code: Formal\nDinner, toasts and dancing" },
      ],
    },
  },
  jain: {
    name: "Jain",
    words: { ...PLAIN_WORDS, head: "॥ णमो अरिहंताणं ॥", quote: "“Parasparopagraho Jivanam”\nAll souls are here to help one another\nTattvartha Sutra 5.21" },
    events: ["Sagai", "Navkar Jaap", "Mehendi", "Pithi", "Sangeet", "Wedding Ceremony", "Swamivatsalya Lunch", "Reception"],
    example: {
      b: "Riddhi", g: "Parth", bp: "D/O Mrs. Sonal and\nMr. Nilesh Shah", gp: "S/O Mrs. Bhavna and\nMr. Hemant Mehta", bg: "Mrs. Kokila and\nMr. Ramesh Shah", gg: "Mrs. Manjula and\nMr. Jayantilal Mehta",
      ev: [
        { n: "Navkar Jaap", day: -3, at: "09:00", v: HOME("Shah"), x: "Navkarsi will be served" },
        { n: "Mehendi", day: -2, at: "15:00", v: HOME("Shah"), x: "Dress Code: Shades of green" },
        { n: "Sangeet", day: -1, at: "18:00", v: GARDEN, x: "Garba and dinner\nJain food will be served before sunset" },
        { n: "Wedding Ceremony", day: 0, at: "10:00", v: "Shri Mahavir Bhavan :\n400 Lakeshore Road, Rosewood", x: "Lunch to follow", pdf: { t: "Shubh Vivah" } },
        { n: "Reception", day: 0, at: "17:00", v: HALL },
      ],
    },
  },
  buddhist: {
    name: "Buddhist",
    words: { head: "नमो बुद्धाय", quote: "“May all beings be happy and safe.\nMay all beings be glad at heart”\nFrom the Metta Sutta", intro: PLAIN_WORDS.intro, bless: "With the blessings of our elders" },
    events: ["Engagement", "Buddha Puja", "Mehendi", "Haldi", "Sangeet", "Mangal Parinay", "Welcome Lunch", "Reception"],
    example: {
      b: "Tenzin", g: "Karma", bp: "Daughter of\nMrs. Dolma and Mr. Norbu Lhamo", gp: "Son of\nMrs. Pema and Mr. Sonam Wangchuk", bg: "Mrs. Yangchen and\nMr. Dorje Lhamo", gg: "Mrs. Diki and\nMr. Rinchen Wangchuk",
      ev: [
        { n: "Buddha Puja", day: -1, at: "09:00", v: "Lotus Vihara :\n400 Lakeshore Road, Rosewood", x: "Please wear white or light colours" },
        { n: "Sangeet", day: -1, at: "18:30", v: GARDEN, x: "Music, momos and dancing" },
        { n: "Mangal Parinay", day: 0, at: "10:30", v: "Lotus Vihara :\n400 Lakeshore Road, Rosewood", x: "Blessings by the sangha\nLunch to follow", pdf: { sub: "Wedding Ceremony" } },
        { n: "Reception", day: 1, at: "18:30", v: HALL, x: "Dinner and dancing" },
      ],
    },
  },
};

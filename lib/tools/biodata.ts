/**
 * Marriage biodata maker: the fields, the three designs and how a biodata is laid out on an A4 page. No React and no
 * network: the page is drawn on the visitor's own device (components/tools/BiodataMaker.tsx), and nothing they type or
 * upload is sent to the server.
 */

export type BiodataLang = "en" | "hi";
export type Field = { id: string; label: string; value: string };
export type Section = { key: "personal" | "work" | "family" | "contact"; fields: Field[] };
export type Biodata = { name: string; blessing: string; lang: BiodataLang; design: DesignKey; sections: Section[] };

export type DesignKey = "marigold" | "plum" | "sage";
export const DESIGNS: { key: DesignKey; label: string; paper: string; ink: string; accent: string; soft: string }[] = [
  { key: "marigold", label: "Marigold", paper: "#FFFBF2", ink: "#4A1D1A", accent: "#A8481F", soft: "#F4D9A6" },
  { key: "plum", label: "Plum", paper: "#FFFDFB", ink: "#2F1A3C", accent: "#5B2F73", soft: "#E3D3EC" },
  { key: "sage", label: "Sage", paper: "#FBFDF8", ink: "#1F3427", accent: "#2F6547", soft: "#D3E4D6" },
];

export const SECTION_TITLES: Record<BiodataLang, Record<Section["key"], string>> = {
  en: { personal: "Personal details", work: "Education & work", family: "Family", contact: "Contact" },
  hi: { personal: "व्यक्तिगत जानकारी", work: "शिक्षा और कार्य", family: "परिवार", contact: "संपर्क" },
};
export const BLESSINGS: { key: string; label: string }[] = [
  { key: "॥ श्री गणेशाय नमः ॥", label: "॥ श्री गणेशाय नमः ॥" },
  { key: "ੴ", label: "ੴ" },
  { key: "بِسْمِ ٱللَّٰهِ", label: "بِسْمِ ٱللَّٰهِ" },
  { key: "", label: "None" },
];
const LABELS: Record<BiodataLang, Record<string, string>> = {
  en: { dob: "Date of birth", tob: "Time of birth", pob: "Place of birth", height: "Height", religion: "Religion", mother: "Mother tongue", gotra: "Gotra", edu: "Education", job: "Occupation", company: "Works at", city: "City", father: "Father", mum: "Mother", sib: "Brothers & sisters", native: "Native place", person: "Contact person", phone: "Phone", address: "Address" },
  hi: { dob: "जन्म तिथि", tob: "जन्म समय", pob: "जन्म स्थान", height: "क़द", religion: "धर्म", mother: "मातृभाषा", gotra: "गोत्र", edu: "शिक्षा", job: "व्यवसाय", company: "कार्यस्थल", city: "शहर", father: "पिता", mum: "माता", sib: "भाई-बहन", native: "मूल निवास", person: "संपर्क व्यक्ति", phone: "फ़ोन", address: "पता" },
};
const IDS: Record<Section["key"], string[]> = {
  personal: ["dob", "tob", "pob", "height", "religion", "mother", "gotra"],
  work: ["edu", "job", "company", "city"],
  family: ["father", "mum", "sib", "native"],
  contact: ["person", "phone", "address"],
};
export const SECTION_KEYS = Object.keys(IDS) as Section["key"][];

export const emptyBiodata = (lang: BiodataLang = "en"): Biodata => ({
  name: "", blessing: BLESSINGS[0].key, lang, design: "marigold",
  sections: SECTION_KEYS.map((key) => ({ key, fields: IDS[key].map((id) => ({ id, label: LABELS[lang][id], value: "" })) })),
});

/** Changes the language of the headings and of labels the person hasn't renamed. What they typed stays as it is. */
export function relabel(b: Biodata, lang: BiodataLang): Biodata {
  const old = LABELS[b.lang];
  return { ...b, lang, sections: b.sections.map((s) => ({ ...s, fields: s.fields.map((f) => (old[f.id] && f.label === old[f.id] ? { ...f, label: LABELS[lang][f.id] } : f)) })) };
}

/** A saved copy from this device, made safe to use: known sections in order, text only, sensible lengths. */
export function cleanBiodata(x: unknown): Biodata {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Biodata>;
  const lang: BiodataLang = o.lang === "hi" ? "hi" : "en";
  const base = emptyBiodata(lang);
  const str = (v: unknown, n: number) => (typeof v === "string" ? v : "").slice(0, n);
  return {
    name: str(o.name, 80), lang, blessing: typeof o.blessing === "string" ? o.blessing.slice(0, 60) : base.blessing,
    design: DESIGNS.some((d) => d.key === o.design) ? (o.design as DesignKey) : base.design,
    sections: base.sections.map((s) => {
      const got = Array.isArray(o.sections) ? o.sections.find((y) => y?.key === s.key) : null;
      return got && Array.isArray(got.fields) ? { key: s.key, fields: got.fields.slice(0, 14).map((f, i) => ({ id: str(f?.id, 20) || `f${i}`, label: str(f?.label, 40), value: str(f?.value, 240) })) } : s;
    }),
  };
}

/** What goes on the page: only filled-in lines, and only sections that have one. */
export const filled = (b: Biodata) => b.sections.map((s) => ({ title: SECTION_TITLES[b.lang][s.key], rows: s.fields.filter((f) => f.value.trim() && f.label.trim()) })).filter((s) => s.rows.length);

/** Breaks text into lines that fit `width`; a single long word is cut. `measure` gives a string's width. */
export function wrap(text: string, width: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (let word of para.split(/\s+/).filter(Boolean)) {
      if (measure(line ? `${line} ${word}` : word) <= width) { line = line ? `${line} ${word}` : word; continue; }
      if (line) out.push(line);
      while (measure(word) > width && [...word].length > 1) {
        const ch = [...word];
        let n = ch.length - 1;
        while (n > 1 && measure(ch.slice(0, n).join("")) > width) n--;
        out.push(ch.slice(0, n).join(""));
        word = ch.slice(n).join("");
      }
      line = word;
    }
    if (line) out.push(line);
  }
  return out;
}

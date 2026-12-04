/**
 * Sample wedding photos for the /photos landing page and the /photos/demo gallery.
 * Files live in public/photos/samples/<file>.webp (long edge 1400px) and <file>-t.webp (640px thumbnail).
 * All are CC0 / public domain (WordPress.org Photo Directory and rawpixel's public-domain collection);
 * the source page of each is kept here so the licence can be checked.
 */
export type SamplePhoto = { file: string; album: string; alt: string; w: number; h: number; source: string };

export const SAMPLE_ALBUMS = [
  { id: "mehendi", name: "Mehendi" },
  { id: "sangeet", name: "Sangeet" },
  { id: "wedding", name: "Wedding" },
  { id: "decor", name: "Decor & details" },
];

export const SAMPLE_PHOTOS: SamplePhoto[] = [
  { file: "mandap-garden", album: "decor", alt: "A mandap draped in pink, red and yellow in a garden", w: 1400, h: 1021, source: "https://wordpress.org/photos/photo/25065bfd5a/" },
  { file: "ring-exchange", album: "wedding", alt: "Bride and groom exchanging rings", w: 933, h: 1400, source: "https://wordpress.org/photos/photo/619654b85a/" },
  { file: "mehendi-supari", album: "mehendi", alt: "Hennaed hands holding betel nuts", w: 933, h: 1400, source: "https://wordpress.org/photos/photo/39065bf0ab/" },
  { file: "bridal-bangles", album: "mehendi", alt: "A bride's hennaed hands with red bangles", w: 1024, h: 768, source: "https://www.rawpixel.com/image/6029692" },
  { file: "sangeet-dance", album: "sangeet", alt: "A woman with flowers in her hair dancing at the sangeet", w: 933, h: 1400, source: "https://wordpress.org/photos/photo/456549784e/" },
  { file: "groom-sehra", album: "decor", alt: "The groom's safa with a pearl sehra", w: 1400, h: 1125, source: "https://wordpress.org/photos/photo/10165c1f41/" },
  { file: "bride-namaste", album: "wedding", alt: "A bride in red folding her hands in namaste", w: 880, h: 768, source: "https://www.rawpixel.com/image/5919721" },
  { file: "mangalsutra", album: "wedding", alt: "The groom placing a necklace on the bride", w: 957, h: 1400, source: "https://wordpress.org/photos/photo/512654b17f/" },
  { file: "fairy-lights", album: "sangeet", alt: "Fairy lights strung across the sangeet night sky", w: 1400, h: 629, source: "https://wordpress.org/photos/photo/68165be12b/" },
  { file: "mehendi-hands", album: "mehendi", alt: "Detailed bridal mehendi on both hands", w: 1050, h: 1400, source: "https://wordpress.org/photos/photo/1156777a2c/" },
  { file: "pheras-hands", album: "wedding", alt: "The bride's hand during the wedding rituals", w: 931, h: 1024, source: "https://www.rawpixel.com/image/6039732" },
  { file: "mandap-drapes", album: "decor", alt: "Colourful drapes leading to the wedding stage", w: 1400, h: 842, source: "https://wordpress.org/photos/photo/21265cdae9/" },
  { file: "bridal-jewellery", album: "mehendi", alt: "Bridal rings, kangan and mehendi", w: 1024, h: 683, source: "https://www.rawpixel.com/image/6029712" },
  { file: "supari-exchange", album: "wedding", alt: "Bride and groom exchanging betel nuts", w: 1400, h: 933, source: "https://wordpress.org/photos/photo/31665bf0c7/" },
  { file: "bridal-feet", album: "wedding", alt: "The bride's feet with alta and toe rings", w: 680, h: 1024, source: "https://www.rawpixel.com/image/5924300" },
];

export const sampleThumb = (p: SamplePhoto) => `/photos/samples/${p.file}-t.webp`;
export const sampleFull = (p: SamplePhoto) => `/photos/samples/${p.file}.webp`;

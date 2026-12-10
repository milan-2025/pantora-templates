import type { CollectionConfig } from "payload";
import { authenticated, nobody } from "@/lib/cms/access";

/** People found in a wedding gallery's photos: a group of faces that look alike, named by the couple if they like. */
export const PhotoPeople: CollectionConfig = {
  slug: "photo-people",
  labels: { singular: "Person (face group)", plural: "People (face groups)" },
  admin: {
    group: "Wedding photos",
    hidden: true,
    description: "Face groups in gallery photos. Managed from the couple's dashboard (People tab).",
  },
  access: { read: authenticated, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: "gallery", type: "relationship", relationTo: "photo-galleries", required: true, index: true },
    { name: "name", type: "text" },
    { name: "hidden", type: "checkbox", defaultValue: false, admin: { description: "The couple hid this person from their People list." } },
    { name: "c", type: "text", label: "Average face code", admin: { description: "base64 of 128 float32 numbers." } },
    { name: "n", type: "number", label: "Faces", defaultValue: 0 },
    { name: "cover", type: "json", admin: { description: "{ i: item id, b: box, q: quality }: the clearest face, used as this person's picture." } },
  ],
};

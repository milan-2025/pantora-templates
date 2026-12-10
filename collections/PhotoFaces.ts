import type { CollectionConfig } from "payload";
import { authenticated, nobody } from "@/lib/cms/access";

/**
 * Faces found in wedding photos, for "People" in the couple's dashboard and guests' "Find my photos".
 * Each is a box in one photo plus a face code (128 numbers). Found in a browser; no photo is ever sent for this.
 * Deleted with their photo and with their gallery.
 */
export const PhotoFaces: CollectionConfig = {
  slug: "photo-faces",
  labels: { singular: "Face", plural: "Faces" },
  admin: {
    group: "Wedding photos",
    hidden: true,
    description: "Faces found in gallery photos. Managed from the couple's dashboard (People tab).",
  },
  access: { read: authenticated, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: "gallery", type: "relationship", relationTo: "photo-galleries", required: true, index: true },
    { name: "item", type: "relationship", relationTo: "photo-items", required: true, index: true },
    { name: "person", type: "text", index: true, admin: { description: "Id of a photo-people record." } },
    { name: "box", type: "json", admin: { description: "[x, y, width, height], from 0 to 1 of the photo's size." } },
    { name: "v", type: "text", label: "Face code", admin: { description: "base64 of 128 float32 numbers." } },
    { name: "s", type: "number", label: "Detection score" },
  ],
};

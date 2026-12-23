import type { CollectionConfig } from "payload";
import { authenticated, nobody } from "@/lib/cms/access";

/**
 * What happens inside a guest app: chat messages, the couple's announcements, join requests, bingo cards, and the
 * other games (polls and votes, quiz answers, reactions, song requests, hunt stamps, blessings, joota chupai bids).
 */
export const GuestAppPosts: CollectionConfig = {
  slug: "guest-app-posts",
  labels: { singular: "Guest app post", plural: "Guest app posts" },
  admin: {
    group: "Wedding invites",
    useAsTitle: "name",
    defaultColumns: ["kind", "name", "text", "status", "app", "createdAt"],
    description: "Chat, announcements, join requests, bingo cards and other games from guest apps. Couples moderate these from the planner.",
  },
  defaultSort: "-createdAt",
  access: { read: authenticated, create: nobody, update: authenticated, delete: authenticated },
  fields: [
    { name: "app", type: "relationship", relationTo: "guest-apps", required: true, index: true },
    {
      type: "row",
      fields: [
        { name: "kind", type: "select", required: true, index: true, options: ["chat", "news", "join", "bingo", "poll", "vote", "quiz", "react", "song", "stamp", "bless", "bid"], admin: { width: "25%" } },
        { name: "room", type: "text", index: true, admin: { width: "25%", description: "Chat room: all, bride, groom" } },
        { name: "status", type: "select", defaultValue: "shown", index: true, options: ["shown", "hidden", "pending", "approved", "declined"], admin: { width: "25%" } },
        { name: "fn", type: "text", admin: { width: "25%", description: "Function (bingo), poll (vote), photo or post (reaction), stamp number" } },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "by", type: "text", index: true, admin: { width: "50%", description: "Family link it came from, or 'host'" } },
        { name: "side", type: "text", admin: { width: "50%", description: "bride or groom (for the sides' score)" } },
      ],
    },
    { name: "name", type: "text" },
    { name: "text", type: "textarea" },
    { name: "data", type: "json" },
  ],
};

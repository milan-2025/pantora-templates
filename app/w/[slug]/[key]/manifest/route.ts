import { getPayloadClient } from "@/lib/cms/queries";
import { coupleNames } from "@/lib/invites";
import { GuestAppError, openAsGuest } from "@/lib/guestApp/server";

export const dynamic = "force-dynamic";

/** "Add to home screen" for a family's wedding app: opens straight to their own link. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; key: string }> }) {
  const { slug, key } = await params;
  try {
    const ctx = await openAsGuest(await getPayloadClient(), slug, decodeURIComponent(key));
    const start = `/w/${encodeURIComponent(ctx.invite.slug)}/${encodeURIComponent(decodeURIComponent(key))}`;
    const name = coupleNames(ctx.state);
    return Response.json(
      {
        name: `${name} · Wedding`,
        short_name: String(ctx.state.b ?? "Wedding").slice(0, 12) + " ♥",
        start_url: start,
        scope: start,
        display: "standalone",
        background_color: "#fbf6ee",
        theme_color: "#7a1424",
        icons: [
          { src: "/guest-app/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/guest-app/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      { headers: { "content-type": "application/manifest+json", "cache-control": "no-store" } },
    );
  } catch (e) {
    return Response.json({ error: e instanceof GuestAppError ? e.message : "Not found" }, { status: 404 });
  }
}

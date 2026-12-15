import { isBespokeTheme, themeResponse } from "@/lib/shaadi/themes";

/**
 * A bespoke invite theme, empty: the invite maker shows it in an iframe as the live preview and sends the
 * couple's draft to it by postMessage (same site only). Guests never come here; their page is /i/<link>.
 */
export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!isBespokeTheme(name)) return new Response("Not found", { status: 404 });
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");
  return themeResponse(name, { title: "Invite preview · Pandora Templates", description: "Wedding invite preview", image: `${site}/shaadi/og.jpg`, url: `${site}/shaadi/theme/${name}` });
}

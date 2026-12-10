import { getCatalogue, getSettings } from "@/lib/cms/queries";
import { whatsappLink } from "@/lib/format";
import { Nav } from "@/components/sections/Nav";
import { Footer } from "@/components/sections/Footer";
import { FloatingActions } from "@/components/ui/FloatingActions";

/**
 * Menu + footer + WhatsApp bubble around regular pages (homepage, builder pages, blog).
 * cta replaces the menu's main button (Admin → Site settings) on pages with a clearer next step, such as a calculator.
 */
export async function SiteShell({ children, cta: pageCta }: { children: React.ReactNode; cta?: { label: string; url: string } }) {
  const [settings, catalogue] = await Promise.all([getSettings(), getCatalogue().catch(() => [])]);
  const menu = catalogue.map((g) => ({
    label: g.category.label,
    url: g.category.url,
    accent: g.category.accent,
    items: [
      ...g.apps,
      ...g.templates,
      // A category with its own hub page shows one link to it instead of every free tool, so the menu stays short.
      ...(g.category.hub && g.tools.length > 1 ? [{ title: g.category.hub.label, url: g.category.hub.url, kind: "hub" as const }] : g.tools),
    ].map((i) => ({ title: i.title, url: i.url, kind: i.kind })),
  }));
  const cta = pageCta ?? (settings.navCta?.label && settings.navCta?.url ? { label: settings.navCta.label, url: settings.navCta.url } : null);
  return (
    <>
      <Nav links={(settings.navLinks ?? []).map((l) => ({ label: l.label, url: l.url }))} cta={cta} menu={menu} />
      <main className="min-h-[60vh]">{children}</main>
      <Footer settings={settings} catalogue={catalogue} />
      <FloatingActions whatsappHref={whatsappLink(settings.whatsappNumber, settings.whatsappMessage)} />
    </>
  );
}

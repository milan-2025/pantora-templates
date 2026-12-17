import type { Metadata, Viewport } from "next";
import { DM_Serif_Display, Poppins } from "next/font/google";
import "./(frontend)/globals.css";
import NotFound from "./(frontend)/not-found";

// Addresses that match no route at all (e.g. /a/b/c) would otherwise get Next's plain 404, because the site has
// several root layouts (shop, Stays, HostBook, admin). This shows the shop's branded page instead.
const dmSerif = DM_Serif_Display({ variable: "--font-dm-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Page not found | Pandora Templates",
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#FBF5EA" };

export default function GlobalNotFound() {
  return (
    <html lang="en-IN">
      <body className={`${dmSerif.variable} ${poppins.variable} font-sans antialiased`}>
        <NotFound />
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { DM_Serif_Display, Poppins } from "next/font/google";
import "./pdfinvite.css";

const dmSerif = DM_Serif_Display({ variable: "--font-dm-serif", subsets: ["latin"], weight: "400" });
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = { metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000") };
export const viewport: Viewport = { themeColor: "#FBF5EA", width: "device-width", initialScale: 1, viewportFit: "cover" };

/** Root layout for the PDF invite maker and the guests' RSVP page: no site header, so guests only see the couple's invite. */
export default function PdfInviteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${dmSerif.variable} ${poppins.variable} min-h-dvh font-sans antialiased`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

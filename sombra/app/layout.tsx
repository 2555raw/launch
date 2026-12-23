import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/inter";
import "./globals.css";
import Providers from "@/components/Providers";
import { BRAND, SITE_URL, TAGLINE, TICKER } from "@/lib/config";

const description = `${BRAND} is a launchpad for coins that trade in ZEC on Solana. Fund a burner wallet from a shielded Zcash address, launch or trade without a pop-up, and send it all back to Zcash. No accounts, no analytics, no trackers.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${BRAND} · ${TAGLINE}`, template: `%s · ${BRAND}` },
  description,
  applicationName: BRAND,
  icons: { icon: "/icon.svg" },
  openGraph: { title: `${BRAND} · ${TAGLINE}`, description, url: SITE_URL, siteName: BRAND, type: "website" },
  twitter: { card: "summary_large_image", title: `$${TICKER} · ${BRAND}`, description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#07080a", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fredoka";
import "@fontsource-variable/nunito";
import "./globals.css";
import Providers from "@/components/Providers";
import StatusBar from "@/components/StatusBar";
import { BRAND, SITE_URL, SUBLINE, TAGLINE, TICKER } from "@/lib/config";

const description = `${TAGLINE} ${SUBLINE} No accounts, no analytics, no trackers.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${BRAND} · ${TAGLINE}`, template: `%s · ${BRAND}` },
  description,
  applicationName: BRAND,
  icons: { icon: [{ url: "/favicon.ico" }, { url: "/icon-192.png", type: "image/png", sizes: "192x192" }], apple: "/apple-icon.png" },
  openGraph: { title: `${BRAND} · ${TAGLINE}`, description, url: SITE_URL, siteName: BRAND, type: "website", images: [{ url: "/friends.webp", width: 2000, height: 750 }] },
  twitter: { card: "summary_large_image", title: `$${TICKER} · ${BRAND}`, description, images: ["/friends.webp"] },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#0f8cff", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
        <StatusBar />
      </body>
    </html>
  );
}

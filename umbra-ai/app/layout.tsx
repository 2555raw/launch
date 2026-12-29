import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { AppStateProvider } from "@/components/AppState";
import { LoginModal } from "@/components/auth/LoginModal";
import { getLang, getT } from "@/lib/i18n/server";
import { config } from "@/lib/config";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  const title = t("Forgotn — Private AI");
  const description = t("Private chats with leading models. No memory, no history, no tracking. Local by default. Sign in with a wallet on Robinhood Chain.");
  // Link previews (Discord, X, Telegram, iMessage…) need an absolute image URL.
  const image = { url: "/og.png", width: 1200, height: 630, alt: "Forgotn" };
  return {
    metadataBase: new URL(config.appUrl),
    title,
    description,
    openGraph: { type: "website", siteName: "Forgotn", url: "/", title, description, images: [image] },
    twitter: { card: "summary_large_image", site: "@tryForgotn", title, description, images: [image] },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/favicon-64.png", type: "image/png", sizes: "64x64" },
        { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
      ],
      apple: "/apple-icon.png",
    },
    robots: { index: true, follow: true },
    referrer: "no-referrer",
  };
}

export const viewport: Viewport = {
  themeColor: "#090807",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading the nonce makes Next attach it to its own scripts (see middleware.ts).
  await headers();
  const lang = await getLang();
  return (
    <html lang={lang === "zh" ? "zh-CN" : "en"} data-theme="dark" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans">
        <AppStateProvider initialLang={lang}>
          {children}
          <Suspense>
            <LoginModal />
          </Suspense>
        </AppStateProvider>
      </body>
    </html>
  );
}

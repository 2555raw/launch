import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { AppStateProvider } from "@/components/AppState";
import { LoginModal } from "@/components/auth/LoginModal";
import "./globals.css";

export const metadata: Metadata = {
  title: "Umbra — IA privada",
  description: "Chats privados con modelos líderes. Sin memoria, sin historial, sin rastreo. Local por defecto.",
  icons: { icon: "/icon.svg" },
  robots: { index: true, follow: true },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  themeColor: "#090807",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading the nonce makes Next attach it to its own scripts (see middleware.ts).
  await headers();
  return (
    <html lang="es" data-theme="dark" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans">
        <AppStateProvider>
          {children}
          <Suspense>
            <LoginModal />
          </Suspense>
        </AppStateProvider>
      </body>
    </html>
  );
}

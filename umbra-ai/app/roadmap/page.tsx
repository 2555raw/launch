import type { Metadata } from "next";
import { config } from "@/lib/config";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { Roadmap } from "@/components/Roadmap";
import { ROADMAP } from "@/lib/roadmap";
import { getSessionUser } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("Roadmap")} — Forgotn` };
}

export default async function Page() {
  const user = await getSessionUser();
  return (
    <main className="min-h-dvh bg-black text-white">
      <Nav signedIn={Boolean(user)} social={config.social} />
      <Roadmap items={ROADMAP} />
      <Footer />
    </main>
  );
}

import type { Metadata } from "next";
import { config } from "@/lib/config";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { ModelsCatalog } from "@/components/ModelsCatalog";
import { listModels } from "@/lib/ai/registry";
import { getSessionUser } from "@/lib/session";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("Models")} — Forgotn` };
}

export default async function Page() {
  const [user, models] = await Promise.all([getSessionUser(), listModels()]);
  return (
    <main className="min-h-dvh bg-black text-white">
      <Nav signedIn={Boolean(user)} social={config.social} />
      <ModelsCatalog models={models} />
      <Footer />
    </main>
  );
}

import type { Metadata } from "next";
import { config } from "@/lib/config";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { Pricing } from "@/components/Pricing";
import { getSessionUser } from "@/lib/session";
import { getT } from "@/lib/i18n/server";
import { PLANS, PLAN_DAYS, planCreditUsd } from "@/lib/billing";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("Pricing")} — Forgotn` };
}

export default async function Page() {
  const user = await getSessionUser();
  const plans = Object.values(PLANS).map((p) => ({ id: p.id, name: p.name, usd: p.usd, creditUsd: planCreditUsd(p.id), days: PLAN_DAYS }));
  return (
    <main className="min-h-dvh bg-black text-white">
      <Nav signedIn={Boolean(user)} social={config.social} />
      <Pricing plans={plans} signedIn={Boolean(user)} enabled={config.billing.enabled} freeMessages={config.freeMessages} />
      <Footer />
    </main>
  );
}

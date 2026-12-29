import type { Metadata } from "next";
import { DocPage } from "@/components/doc/DocPage";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("Documentation")} — Forgotn` };
}

export default function Page() {
  return <DocPage name="DOCS" />;
}

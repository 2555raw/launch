import type { Metadata } from "next";
import { DocPage } from "@/components/doc/DocPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Documentación — Umbra" };

export default function Page() {
  return <DocPage file="DOCS.md" />;
}

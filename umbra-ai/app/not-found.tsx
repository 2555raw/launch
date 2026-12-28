import Link from "next/link";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getT();
  return (
    <main className="grid min-h-dvh place-items-center bg-[#090807] text-center text-white">
      <div>
        <h1 className="text-[40px] font-semibold tracking-[-0.03em]">404</h1>
        <p className="mt-2 text-neutral-400">{t("This page does not exist.")}</p>
        <Link href="/" className="mt-6 inline-block rounded-lg bg-white px-4 py-2 text-[14px] font-medium text-black">{t("Back to home")}</Link>
      </div>
    </main>
  );
}

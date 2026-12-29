"use client";
import Link from "next/link";
import { Aurora } from "../Aurora";
import { useApp } from "../AppState";

export function FinalCta({ signedIn }: { signedIn: boolean }) {
  const { openLogin, t } = useApp();
  return (
    <section className="mx-auto max-w-[1100px] px-5 sm:px-8">
      <div className="relative flex min-h-[380px] flex-col items-center justify-center overflow-hidden rounded-[22px] border border-white/[0.06] bg-[#120d0b] px-6 text-center">
        <Aurora variant="card" />
        <h2 className="relative text-[32px] font-semibold leading-[1.1] tracking-[-0.035em] text-white sm:text-[44px]">
          {t("Ask your first question.")}
          <br />
          <span className="text-white/75">{t("Private from the first word.")}</span>
        </h2>
        <div className="relative mt-7 flex flex-wrap items-center justify-center gap-4">
          {signedIn ? (
            <Link href="/chat" className="rounded-lg bg-white px-4 py-2 text-[14px] font-medium text-black transition hover:bg-neutral-200">{t("Open chat")}</Link>
          ) : (
            <button onClick={openLogin} className="rounded-lg bg-white px-4 py-2 text-[14px] font-medium text-black transition hover:bg-neutral-200">{t("Try Forgotn")}</button>
          )}
          <span className="text-[13px] text-white/80">{t("No email needed: sign in with a wallet on Robinhood Chain or a passphrase.")}</span>
        </div>
      </div>
    </section>
  );
}

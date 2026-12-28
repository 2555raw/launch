"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "../Logo";
import { useApp } from "../AppState";
import { LangSwitch } from "../LangSwitch";

export function Nav({ signedIn }: { signedIn: boolean }) {
  const { openLogin, t } = useApp();
  const [open, setOpen] = useState(false);
  const links = [
    [t("Product"), "/#product"],
    [t("Models"), "/#models"],
    ["Robinhood Chain", "/#chain"],
    [t("Privacy"), "/privacy"],
    [t("Developers"), "/docs"],
  ];
  return (
    <header className="relative z-20 mx-auto flex h-[72px] max-w-[1280px] items-center justify-between px-5 sm:px-8">
      <Link href="/" className="text-[19px] text-white" aria-label={t("Umbra, home")}><Logo /></Link>
      <nav className="hidden items-center gap-7 text-[14px] text-neutral-200 md:flex" aria-label={t("Main")}>
        {links.map(([l, h]) => (
          <Link key={h} href={h} className="transition hover:text-white">{l}</Link>
        ))}
        <span className="h-4 w-px bg-white/15" />
        <LangSwitch className="text-neutral-300 hover:bg-white/[0.06] hover:text-white" />
        {signedIn ? (
          <Link href="/chat" className="rounded-lg bg-white/[0.08] px-3 py-1.5 font-medium text-white transition hover:bg-white/[0.14]">{t("Open chat")}</Link>
        ) : (
          <>
            <button onClick={openLogin} className="transition hover:text-white">{t("Sign in")}</button>
            <button onClick={openLogin} className="rounded-lg bg-white/[0.08] px-3 py-1.5 font-medium text-white backdrop-blur transition hover:bg-white/[0.14]">{t("Try Umbra")}</button>
          </>
        )}
      </nav>
      <div className="flex items-center gap-1 md:hidden">
        <LangSwitch className="text-neutral-300" />
        <button className="rounded-lg p-2 text-white" aria-label={t("Menu")} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="absolute inset-x-3 top-[64px] z-30 rounded-2xl border border-white/10 bg-[#0d0d0d]/95 p-2 backdrop-blur md:hidden">
          {links.map(([l, h]) => (
            <Link key={h} href={h} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-[15px] text-neutral-200 hover:bg-white/5">{l}</Link>
          ))}
          {signedIn ? (
            <Link href="/chat" className="mt-1 block rounded-lg bg-white px-3 py-2.5 text-center text-[15px] font-medium text-black">{t("Open chat")}</Link>
          ) : (
            <button onClick={() => { setOpen(false); openLogin(); }} className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-[15px] font-medium text-black">{t("Try Umbra")}</button>
          )}
        </div>
      )}
    </header>
  );
}

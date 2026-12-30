"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "../Logo";
import { useApp } from "../AppState";
import { LangSwitch } from "../LangSwitch";

const XIcon = (p: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={p.className}><path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" /></svg>
);
const GitHubIcon = (p: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={p.className}><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>
);

export function Nav({ signedIn, social }: { signedIn: boolean; social: { x: string; github: string } }) {
  const { openLogin, t } = useApp();
  const [open, setOpen] = useState(false);
  const links = [
    [t("Product"), "/#product"],
    [t("Models"), "/models"],
    [t("Developers"), "/docs"],
    [t("Pricing"), "/pricing"],
    [t("Roadmap"), "/roadmap"],
  ];
  return (
    <header className="relative z-20 mx-auto flex h-[58px] max-w-[1100px] items-center justify-between px-5 sm:px-8">
      <Link href="/" className="text-[16px] text-white" aria-label={t("Forgotn, home")}><Logo /></Link>
      <nav className="hidden items-center gap-5 text-[13.5px] text-neutral-300 md:flex" aria-label={t("Main")}>
        {links.map(([l, h]) => (
          <Link key={h} href={h} className="transition hover:text-white">{l}</Link>
        ))}
        <span className="h-4 w-px bg-white/15" />
        <a href={social.x} target="_blank" rel="noopener noreferrer" aria-label="X" className="transition hover:text-white"><XIcon className="h-[13px] w-[13px]" /></a>
        {social.github ? <a href={social.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="transition hover:text-white"><GitHubIcon className="h-[15px] w-[15px]" /></a> : <span aria-hidden="true" className="cursor-default"><GitHubIcon className="h-[15px] w-[15px]" /></span>}
        <LangSwitch className="-mx-1 text-neutral-300 hover:bg-white/[0.06] hover:text-white" />
        {signedIn ? (
          <Link href="/chat" className="rounded-[9px] bg-white/[0.08] px-3 py-1.5 font-semibold text-white transition hover:bg-white/[0.14]">{t("Open chat")}</Link>
        ) : (
          <>
            <button onClick={openLogin} className="transition hover:text-white">{t("Sign in")}</button>
            <button onClick={openLogin} className="rounded-[9px] bg-white/[0.08] px-3 py-1.5 font-semibold text-white backdrop-blur transition hover:bg-white/[0.14]">{t("Try Forgotn")}</button>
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
            <button onClick={() => { setOpen(false); openLogin(); }} className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-[15px] font-medium text-black">{t("Try Forgotn")}</button>
          )}
        </div>
      )}
    </header>
  );
}

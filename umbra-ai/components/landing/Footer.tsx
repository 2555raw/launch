"use client";
import Link from "next/link";
import { Logo } from "../Logo";
import { useT } from "../AppState";

export function Footer() {
  const t = useT();
  const cols: [string, [string, string][]][] = [
    [t("Product"), [[t("Chat"), "/chat"], [t("Models"), "/models"], [t("Pricing"), "/pricing"], ["Robinhood Chain", "/#chain"], [t("Privacy"), "/privacy"]]],
    [t("Developers"), [[t("Documentation"), "/docs"], [t("Install"), "/docs#install"], [t("Deploy"), "/docs#deploy"], [t("Architecture"), "/docs#architecture"]]],
    [t("Legal"), [[t("Terms"), "/terms"], [t("Privacy"), "/privacy"]]],
  ];
  return (
    <footer className="mx-auto max-w-[1100px] px-5 pb-10 pt-20 sm:px-8">
      <div className="grid gap-10 sm:grid-cols-[1fr_auto_auto_auto] sm:gap-16">
        <div>
          <Logo className="text-[17px] text-white" />
          <p className="mt-3 max-w-[260px] text-[13px] text-neutral-500">{t("Private AI. No memory, no history, local by default.")}</p>
        </div>
        {cols.map(([h, links]) => (
          <div key={h}>
            <div className="text-[13px] font-medium text-white">{h}</div>
            <ul className="mt-3 space-y-2 text-[13px] text-neutral-400">
              {links.map(([l, href]) => (
                <li key={href + l}><Link href={href} className="hover:text-white">{l}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-6 text-[12px] text-neutral-500">
        <span>© {new Date().getFullYear()} Forgotn</span>
        <span>{t("Model, provider and network names and logos belong to their owners and are shown only to indicate compatibility.")}</span>
      </div>
    </footer>
  );
}

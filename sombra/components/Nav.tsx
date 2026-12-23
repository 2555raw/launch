"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BRAND } from "@/lib/config";
import WalletPill from "./WalletPill";

const LANDING = [
  { href: "#privacy", label: "Privacy" },
  { href: "#trip", label: "Round trip" },
  { href: "#fees", label: "Fees" },
  { href: "#stages", label: "Stages" },
];
const APP = [
  { href: "/pad", label: "Coins" },
  { href: "/pad/launch", label: "Launch" },
  { href: "/pad/wallet", label: "Wallet" },
  { href: "/pad/terminal", label: "Terminal" },
  { href: "/pad/docs", label: "How it works" },
];

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label={`${BRAND} home`}>
      <img src="/logo-64.png" alt="" width={34} height={34} />
      <span>{BRAND.toLowerCase()}</span>
    </Link>
  );
}

export default function Nav({ app = false }: { app?: boolean }) {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const links = app ? APP : LANDING;
  return (
    <header className={`nav${scrolled ? " scrolled" : ""}`}>
      <div className="wrap">
        <Brand />
        <nav className="nav-links" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="nav-right">
          {app ? <WalletPill /> : (
            <>
              <Link href="/pad/docs" className="btn btn-ghost btn-sm">How it works</Link>
              <Link href="/pad" className="btn btn-fire btn-sm">Open app</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

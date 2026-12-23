"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BRAND, TICKER, TOKEN_MINT, X_HANDLE } from "@/lib/config";
import WalletPill from "./WalletPill";
import CaChip from "./CaChip";

const LINKS = [
  { href: "/pad/launch", label: "Launch" },
  { href: "/pad", label: "Coins" },
  { href: "/pad/wallet", label: "Wallet" },
  { href: "/pad/terminal", label: "Terminal" },
  { href: "/pad/docs", label: "Docs" },
];

const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label={`${BRAND} home`}>
      <img src="/logo-64.png" alt="" width={28} height={28} />
      <span>{BRAND.toLowerCase()}</span>
    </Link>
  );
}

export function XIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="currentColor">
      <path d="M18.244 2H21.5l-7.5 8.57L22.75 22h-6.86l-5.37-7.02L4.4 22H1.14l8.03-9.17L.75 2h7.03l4.85 6.42L18.244 2Zm-1.2 18h1.9L6.98 3.9H4.94L17.044 20Z" />
    </svg>
  );
}

function Search() {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ref.current?.focus(); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  return (
    <form
      className="nav-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const v = q.trim();
        if (!v) return;
        router.push(MINT.test(v) ? `/pad/coin/${v}` : `/pad?q=${encodeURIComponent(v)}`);
        ref.current?.blur();
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search coins, paste a mint" aria-label="Search coins" />
      <kbd>⌘K</kbd>
    </form>
  );
}

export default function Nav(_: { app?: boolean }) {
  const path = usePathname();
  const active = (href: string) => (href === "/pad" ? path === "/pad" || path.startsWith("/pad/coin") : path.startsWith(href));

  return (
    <>
      <div className="announce">
        {TOKEN_MINT ? (
          <span className="announce-ca"><b>${TICKER}</b> is live <CaChip variant="dark" /> <a href={`https://pump.fun/coin/${TOKEN_MINT}`} target="_blank" rel="noreferrer noopener">Trade it on pump.fun →</a></span>
        ) : (
          <span>Our X account: <a href={`https://x.com/${X_HANDLE}`} target="_blank" rel="noreferrer noopener">@{X_HANDLE}</a> — please follow this account only.</span>
        )}
      </div>
      <header className="nav">
        <div className="nav-in">
          <Brand />
          <nav className="nav-links" aria-label="Main">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="nav-right">
            <Search />
            <a className="nav-chip nav-x" href={`https://x.com/${X_HANDLE}`} target="_blank" rel="noreferrer noopener"><XIcon />@{X_HANDLE}</a>
            <Link href="/pad/launch" className="nav-chip nav-launch">Launch a token</Link>
            <WalletPill />
          </div>
        </div>
      </header>
    </>
  );
}

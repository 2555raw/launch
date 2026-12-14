"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LiveProvider, useLive } from "@/lib/live";
import { pct, px } from "@/lib/api";

const NAV = [
  ["/", "Office"], ["/dashboard", "Trading Dashboard"], ["/bark", "BARK AI"], ["/trades", "Active Trades"],
  ["/analysis", "Market Analysis"], ["/portfolio", "Portfolio"], ["/backtesting", "Backtesting"],
  ["/agents", "Agent Management"], ["/settings", "Settings"],
] as const;

function Status() {
  const { connected, stale, reason, account } = useLive();
  const ok = connected && !stale;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="rounded-md bg-amber/15 px-2 py-1 font-bold text-amber">MODO {account?.mode ?? "PAPER"}</span>
      <span className={`rounded-md px-2 py-1 ${ok ? "bg-up/15 text-up" : "bg-down/15 text-down"}`}>
        {ok ? "● datos en vivo" : connected ? `● ${reason ?? "datos detenidos"}` : "● backend desconectado"}
      </span>
      {account?.halted && <span className="rounded-md bg-down px-2 py-1 font-bold text-white">CUENTA DETENIDA</span>}
    </div>
  );
}

function Tape() {
  const { markets } = useLive();
  if (!markets.length) return <div className="px-4 py-2 text-xs text-mut">Cargando precios de las criptos…</div>;
  return (
    <div className="flex gap-5 overflow-x-auto px-4 py-2 text-sm [scrollbar-width:none]">
      {markets.filter((c) => c.available).map((c) => (
        <span key={c.symbol} className="flex shrink-0 items-baseline gap-1.5" title={c.name}>
          <b>{c.symbol}</b>
          <span className="num">{px(c.last)}</span>
          <span className={`num text-xs ${(c.change_24h_pct ?? 0) >= 0 ? "text-up" : "text-down"}`}>
            {pct(c.change_24h_pct)}
          </span>
        </span>
      ))}
      <span className="shrink-0 text-xs text-mut">spot OKX · USDT</span>
    </div>
  );
}

function Toasts() {
  const { toasts, dismiss } = useLive();
  return (
    <div className="fixed right-4 bottom-4 z-50 flex w-[min(380px,calc(100vw-32px))] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} onClick={() => dismiss(t.id)}
          className={`panel border-l-4 p-3 text-left text-sm shadow-xl ${t.level === "alert" ? "border-l-pink" : t.level === "warn" ? "border-l-amber" : "border-l-neon"}`}>
          {t.message}
        </button>
      ))}
    </div>
  );
}

function Inner({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { price, prevLast } = useLive();
  const dir = price && prevLast ? Math.sign(price.last - prevLast) : 0;
  return (
    <div className="flex min-h-screen">
      <nav className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col gap-1 border-r border-line bg-panel p-3 lg:flex">
        <div className="mb-4 px-2 pt-2">
          <div className="font-pixel text-2xl leading-none text-neon">BARK HQ</div>
          <div className="text-xs text-mut">BTC Command Center</div>
        </div>
        {NAV.map(([href, label]) => (
          <Link key={href} href={href}
            className={`rounded-lg px-3 py-2 text-sm ${path === href ? "bg-panel2 text-neon" : "text-ink hover:bg-panel2"}`}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur">
          <div className="flex flex-wrap items-center gap-3 px-4 pt-3">
            <div className="flex items-baseline gap-2">
              <span className="text-sm text-mut">BTC-USDT perp</span>
              <span className={`num text-xl font-bold ${dir > 0 ? "text-up" : dir < 0 ? "text-down" : ""}`}>
                {price ? px(price.last) : "—"}
              </span>
            </div>
            <div className="ml-auto"><Status /></div>
          </div>
          <div className="flex gap-1 overflow-x-auto px-3 pt-2 lg:hidden [scrollbar-width:none]">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href}
                className={`shrink-0 rounded-md px-3 py-2 text-sm ${path === href ? "bg-panel2 text-neon" : "text-mut"}`}>
                {label}
              </Link>
            ))}
          </div>
          <Tape />
        </header>
        <main className="min-w-0 flex-1 p-4">{children}</main>
      </div>
      <Toasts />
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return <LiveProvider><Inner>{children}</Inner></LiveProvider>;
}

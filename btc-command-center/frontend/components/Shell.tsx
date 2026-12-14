"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LiveProvider, useLive } from "@/lib/live";
import { HQProvider, useHQ } from "@/lib/hq";
import { px } from "@/lib/api";
import { CryptoBar } from "@/components/hq/CryptoBar";
import { FloatingApprovals } from "@/components/hq/ui";
import { useUnreadNews } from "@/lib/news";

type Item = { href: string; label: string; icon: string };
const HQ_NAV: Item[] = [
  { href: "/", label: "Overview", icon: "M3 3h7v7H3zM14 3h7v4h-7zM14 10h7v11h-7zM3 13h7v8H3z" },
  { href: "/office", label: "Office", icon: "M3 21V8l9-5 9 5v13M9 21v-6h6v6" },
  { href: "/agents", label: "Agents", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" },
  { href: "/tasks", label: "Tasks", icon: "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" },
  { href: "/approvals", label: "Approvals", icon: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7zM8.5 12l2.5 2.5 4.5-5" },
  { href: "/chat", label: "AI Chat", icon: "M4 5h16v11H8l-4 4z" },
  { href: "/news", label: "News", icon: "M4 5h13v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM17 9h3v10a2 2 0 0 1-2 2M8 9h5M8 13h5M8 17h3" },
  { href: "/activity", label: "Activity", icon: "M3 12h4l3-8 4 16 3-8h4" },
  { href: "/knowledge", label: "Knowledge", icon: "M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z" },
  { href: "/settings", label: "Settings", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 13.7H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10.3 3V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" },
];
const TRADING_NAV: Item[] = [
  { href: "/trading", label: "Trading Floor", icon: "" }, { href: "/dashboard", label: "Dashboard", icon: "" },
  { href: "/bark", label: "BARK AI", icon: "" }, { href: "/trades", label: "Active Trades", icon: "" },
  { href: "/analysis", label: "Market Analysis", icon: "" }, { href: "/portfolio", label: "Portfolio", icon: "" },
  { href: "/backtesting", label: "Backtesting", icon: "" }, { href: "/trading/agents", label: "Trading Agents", icon: "" },
];
const OFFICE_PAGES = ["/", "/office"];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

function Status() {
  const { connected, stale, reason, account } = useLive();
  const ok = connected && !stale;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span className="rounded-md border border-amber/30 bg-amber/10 px-2 py-0.5 font-semibold text-amber">PAPER</span>
      <span className={`rounded-md border px-2 py-0.5 ${ok ? "border-up/30 bg-up/10 text-up" : "border-down/30 bg-down/10 text-down"}`}>
        {ok ? "● datos en vivo" : connected ? `● ${reason ?? "datos detenidos"}` : "● backend desconectado"}
      </span>
      {account?.halted && <span className="rounded-md bg-down px-2 py-0.5 font-bold text-white">CUENTA DETENIDA</span>}
    </div>
  );
}

function Toasts() {
  const { toasts, dismiss } = useLive();
  return (
    <div className="fixed top-16 right-4 z-50 flex w-[min(380px,calc(100vw-32px))] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} onClick={() => dismiss(t.id)}
          className={`panel border-l-4 p-3 text-left text-sm shadow-xl ${t.level === "alert" ? "border-l-pink" : t.level === "warn" ? "border-l-amber" : "border-l-neon"}`}>
          {t.message}
        </button>
      ))}
    </div>
  );
}

function NavLink({ it, active, badge, compact, soft }: { it: Item; active: boolean; badge?: number; compact?: boolean; soft?: boolean }) {
  return (
    <Link href={it.href} aria-current={active ? "page" : undefined}
      className={`group relative flex items-center gap-2.5 rounded-lg px-3 ${compact ? "py-1.5 text-[13px]" : "py-2 text-sm"} transition-colors ${active ? "bg-white/[.06] text-ink" : "text-mut hover:bg-white/[.03] hover:text-ink"}`}>
      {active && <span className="absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-full bg-neon" />}
      {it.icon && <Icon d={it.icon} />}
      <span className="truncate">{it.label}</span>
      {!!badge && <span className={`ml-auto rounded-full px-1.5 text-[10px] font-bold ${soft ? "bg-white/10 text-ink" : "bg-pink text-white"}`}
        title={soft ? "Noticias nuevas desde tu última visita" : undefined}>{badge > 99 ? "99+" : badge}</span>}
    </Link>
  );
}

function Sidebar({ path }: { path: string }) {
  const { data } = useHQ();
  const pending = data?.approvals.length ?? 0;
  const unread = useUnreadNews();
  const active = (h: string) => (h === "/" ? path === "/" : path === h || (path.startsWith(h + "/") && h !== "/trading"));
  return (
    <nav className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-white/[.06] bg-[#0a0c14] lg:flex">
      <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-neon to-[#2a8f86] font-pixel text-lg text-[#06201a]">H</span>
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-tight">AI Headquarters</div>
          <div className="text-[11px] text-mut">BARK HQ · Command Center</div>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3">
        {HQ_NAV.map((it) => <NavLink key={it.href} it={it} active={active(it.href)} badge={it.href === "/approvals" ? pending : it.href === "/news" && path !== "/news" ? unread : undefined}
          soft={it.href === "/news"} />)}
        <div className="mt-5 mb-1 px-3 text-[10px] font-semibold tracking-[.14em] text-mut/70 uppercase">Trading</div>
        {TRADING_NAV.map((it) => <NavLink key={it.href} it={it} compact active={path === it.href} />)}
      </div>
      <Link href="/settings" className="mx-3 mb-14 rounded-xl border border-white/[.06] bg-white/[.02] p-3 text-xs hover:border-white/10">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${data?.ai.configured ? "bg-up" : "bg-mut"}`} />
          <span className="font-medium">{data ? (data.ai.configured ? "IA conectada" : "IA no conectada") : "Conectando…"}</span>
          {data?.demo && <span className="ml-auto rounded bg-amber/15 px-1.5 text-[10px] font-bold text-amber">DEMO</span>}
        </div>
        <div className="mt-1 truncate text-mut">{data?.ai.configured ? data.ai.model : "Añade tu API Key en Settings"}</div>
      </Link>
    </nav>
  );
}

function Inner({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { price, prevLast } = useLive();
  const { data } = useHQ();
  const dir = price && prevLast ? Math.sign(price.last - prevLast) : 0;
  const pending = data?.approvals.length ?? 0;
  return (
    <div className="flex min-h-screen">
      <Sidebar path={path} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-white/[.06] bg-bg/85 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 lg:px-6">
            <span className="font-semibold tracking-tight lg:hidden">AI HQ</span>
            <div className="flex items-baseline gap-2">
              <span className="text-xs text-mut">BTC-USDT perp</span>
              <span className={`num text-base font-semibold transition-colors ${dir > 0 ? "text-up" : dir < 0 ? "text-down" : ""}`}>{price ? px(price.last) : "—"}</span>
            </div>
            <div className="ml-auto"><Status /></div>
          </div>
          <div className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden [scrollbar-width:none]">
            {[...HQ_NAV, ...TRADING_NAV].map((it) => (
              <Link key={it.href} href={it.href}
                className={`shrink-0 rounded-md px-2.5 py-1.5 text-[13px] ${path === it.href ? "bg-white/[.07] text-ink" : "text-mut"}`}>
                {it.label}{it.href === "/approvals" && pending ? <span className="ml-1 rounded-full bg-pink px-1.5 text-[10px] font-bold text-white">{pending}</span> : null}
              </Link>
            ))}
          </div>
        </header>
        <main key={path} className="hq-page min-w-0 flex-1 p-4 pb-16 lg:px-6">{children}</main>
      </div>
      <Toasts />
      {path !== "/approvals" && <FloatingApprovals hideOnDesktop={OFFICE_PAGES.includes(path)} />}
      <CryptoBar />
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return <LiveProvider><HQProvider><Inner>{children}</Inner></HQProvider></LiveProvider>;
}

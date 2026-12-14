"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { LiveProvider, useLive } from "@/lib/live";
import { HQProvider, useHQ } from "@/lib/hq";
import { px } from "@/lib/api";
import { CryptoBar } from "@/components/hq/CryptoBar";
import { FloatingApprovals } from "@/components/hq/ui";
import { useUnreadNews } from "@/lib/news";

type Item = { href: string; label: string; icon: string };
const HQ_NAV: Item[] = [
  { href: "/overview", label: "Overview", icon: "M3 3h7v7H3zM14 3h7v4h-7zM14 10h7v11h-7zM3 13h7v8H3z" },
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
  { href: "/trading", label: "Trading Floor", icon: "M3 20h18M5 20V10l7-5 7 5v10M9 20v-5h6v5" },
  { href: "/dashboard", label: "Dashboard", icon: "M4 19V5M4 19h16M8 15l3-4 3 2 5-6" },
  { href: "/bark", label: "BARK AI", icon: "M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8zM18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" },
  { href: "/trades", label: "Active Trades", icon: "M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" },
  { href: "/analysis", label: "Market Analysis", icon: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4M8 13l2-2 2 2 2-3" },
  { href: "/portfolio", label: "Portfolio", icon: "M12 3v9h9A9 9 0 1 1 12 3zM15 3.5A9 9 0 0 1 20.5 9H15z" },
  { href: "/backtesting", label: "Backtesting", icon: "M3 12a9 9 0 1 0 3-6.7M3 4v4h4M12 8v4l3 2" },
  { href: "/trading/agents", label: "Trading Agents", icon: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 6" },
];
const OFFICE_PAGES = ["/overview", "/office"];

const Icon = ({ d, className = "h-4 w-4" }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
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

function NavLink({ it, active, badge, soft }: { it: Item; active: boolean; badge?: number; soft?: boolean }) {
  return (
    <Link href={it.href} aria-current={active ? "page" : undefined}
      className={`group flex h-8 items-center gap-2.5 rounded-[9px] px-2.5 text-[13px] tracking-[-.01em] transition-[background,color] duration-150 ${
        active ? "bg-white/[.11] text-white shadow-[inset_0_.5px_0_rgba(255,255,255,.12)]" : "text-white/70 hover:bg-white/[.05] hover:text-white"}`}>
      {it.icon && <Icon d={it.icon} className={`h-[17px] w-[17px] transition-colors ${active ? "text-neon" : "text-white/45 group-hover:text-white/70"}`} />}
      <span className="truncate">{it.label}</span>
      {!!badge && (soft
        ? <span className="ml-auto text-[12px] text-white/40 tabular-nums" title="Noticias nuevas desde tu última visita">{badge > 99 ? "99+" : badge}</span>
        : <span className="ml-auto grid h-[18px] min-w-[18px] place-items-center rounded-full bg-pink px-1.5 text-[11px] font-semibold text-white tabular-nums">{badge > 99 ? "99+" : badge}</span>)}
    </Link>
  );
}

/** Cabecera de sección plegable, como las de la barra lateral del Finder. */
function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  useEffect(() => { if (localStorage.getItem(`hq.nav.${id}`) === "0") setOpen(false); }, [id]);
  const toggle = () => setOpen((o) => { localStorage.setItem(`hq.nav.${id}`, o ? "0" : "1"); return !o; });
  return (
    <div className="mt-4">
      <button onClick={toggle} aria-expanded={open}
        className="group flex w-full items-center px-2.5 pb-1 text-[11px] font-semibold text-white/35 hover:text-white/55">
        {title}
        <svg viewBox="0 0 24 24" className={`ml-auto h-3 w-3 opacity-0 transition group-hover:opacity-100 ${open ? "rotate-90" : ""}`}
          fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
      </button>
      {open && <div className="flex flex-col gap-px">{children}</div>}
    </div>
  );
}

function Sidebar({ path }: { path: string }) {
  const { data } = useHQ();
  const pending = data?.approvals.length ?? 0;
  const unread = useUnreadNews();
  const active = (h: string) => (h === "/" ? path === "/" : path === h || (path.startsWith(h + "/") && h !== "/trading"));
  const ai = data?.ai.configured;
  return (
    <div className="sticky top-0 hidden h-screen w-60 shrink-0 p-2 lg:block">
      <nav aria-label="Navegación principal"
        className="glass-side flex h-full flex-col overflow-hidden rounded-[18px]">
        <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
          <span className="app-icon grid h-[30px] w-[30px] place-items-center rounded-[8px] font-pixel text-[15px] text-[#06201a]">H</span>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-[13px] font-semibold tracking-[-.01em] text-white">AI Headquarters</div>
            <div className="truncate text-[11px] text-white/40">Command Center</div>
          </div>
        </div>
        <div className="hq-scroll flex flex-1 flex-col overflow-y-auto px-2 pb-3">
          <Section id="hq" title="Headquarters">
            {HQ_NAV.map((it) => <NavLink key={it.href} it={it} active={active(it.href)} soft={it.href === "/news"}
              badge={it.href === "/approvals" ? pending : it.href === "/news" && path !== "/news" ? unread : undefined} />)}
          </Section>
          <Section id="trading" title="Trading">
            {TRADING_NAV.map((it) => <NavLink key={it.href} it={it} active={path === it.href} />)}
          </Section>
        </div>
        <Link href="/settings" className="m-2 flex items-center gap-2.5 rounded-[12px] bg-white/[.04] px-3 py-2.5 transition hover:bg-white/[.07]">
          <span className="relative grid h-7 w-7 place-items-center rounded-full bg-white/[.06]">
            <Icon d="M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8z" className={`h-3.5 w-3.5 ${ai ? "text-neon" : "text-white/40"}`} />
            <span className={`absolute -right-px -bottom-px h-2 w-2 rounded-full ring-2 ring-[#151822] ${ai ? "bg-up" : "bg-white/30"}`} />
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-white/90">
              {data ? (ai ? "IA conectada" : "IA no conectada") : "Conectando…"}
              {data?.demo && <span className="rounded-[4px] bg-amber/15 px-1 text-[9px] font-bold text-amber">DEMO</span>}
            </div>
            <div className="truncate text-[11px] text-white/40">{ai ? data?.ai.model : "Añadir API Key"}</div>
          </div>
          <Icon d="M9 6l6 6-6 6" className="h-3 w-3 text-white/30" />
        </Link>
      </nav>
    </div>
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
        <header className="sticky top-0 z-40 border-b border-white/[.06] bg-bg/60 backdrop-blur-xl backdrop-saturate-150">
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

/** La portada (/) es una página clara a pantalla completa; el resto vive dentro del HQ. */
function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path === "/") return <>{children}<FloatingApprovals hideOnDesktop={false} /></>;
  return <Inner>{children}</Inner>;
}

export function Shell({ children }: { children: React.ReactNode }) {
  return <LiveProvider><HQProvider><Frame>{children}</Frame></HQProvider></LiveProvider>;
}

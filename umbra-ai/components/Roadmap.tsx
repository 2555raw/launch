"use client";
import { useMemo, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useApp } from "./AppState";
import type { RoadmapItem } from "@/lib/roadmap";

const monthName = (ym: string, lang: string) => new Date(`${ym}-01T12:00:00Z`).toLocaleString(lang === "zh" ? "zh-CN" : "en-US", { month: "long", timeZone: "UTC" });
const dayName = (d: string, lang: string) => new Date(`${d}T12:00:00Z`).toLocaleString(lang === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Line-art shapes for the month cards, drawn from simple formulas. */
function Art({ kind }: { kind: number }) {
  const lines: string[] = [];
  if (kind % 4 === 0) for (let i = 0; i < 14; i++) { const r = 6 + i * 3; lines.push(`M${60 - r},50 A${r},${r * 1.25} 0 0 1 ${60 + r},50`); }
  if (kind % 4 === 1) for (let i = 0; i < 12; i++) { const r = 4 + i * 4; lines.push(`M${60 - r},40 A${r},${r * 0.35} 0 1 0 ${60 + r},40 A${r},${r * 0.35} 0 1 0 ${60 - r},40`); }
  if (kind % 4 === 2) for (let i = 0; i < 16; i++) { const x = 30 + i * 4; lines.push(`M${x},${12 + i} L${x + 22},${6 + i} L${x + 22},${50 + i} L${x},${56 + i} Z`); }
  if (kind % 4 === 3) for (let i = 0; i < 14; i++) { const y = 18 + i * 3; let d = `M20,${y}`; for (let x = 20; x <= 100; x += 4) d += ` L${x},${y - Math.exp(-((x - 60) ** 2) / 300) * (18 - i)}`; lines.push(d); }
  return (
    <svg viewBox="0 0 120 70" className="h-[56px] w-[96px] shrink-0" aria-hidden="true">
      {lines.map((d, i) => <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="0.6" />)}
    </svg>
  );
}

export function Roadmap({ items }: { items: RoadmapItem[] }) {
  const { t, lang } = useApp();
  const [product, setProduct] = useState<string>("all");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [showAll, setShowAll] = useState(false);
  const [view, setView] = useState<"timeline" | "list">("timeline");
  const [copied, setCopied] = useState(false);
  const products = [...new Set(items.map((i) => i.product))];
  const shown = items.filter((i) => product === "all" || i.product === product);
  const months = useMemo(() => [...new Set(items.map((i) => i.month))].sort(), [items]);
  const planned = shown.filter((i) => i.status === "planned");
  const shipped = shown.filter((i) => i.status === "shipped");
  const next = items.filter((i) => i.status === "planned").sort((a, b) => (a.date || a.month).localeCompare(b.date || b.month))[0];
  const byMonth = months.map((m) => ({ m, list: planned.filter((i) => i.month === m) })).filter((g) => g.list.length);
  const key = (i: RoadmapItem) => `${i.month}:${i.title}`;

  const Row = ({ i, expanded, showProduct }: { i: RoadmapItem; expanded?: boolean; showProduct?: boolean }) => {
    const isOpen = expanded ?? !!open[key(i)];
    return (
      <div className={`border-b border-white/[0.06] last:border-0 ${isOpen && !expanded ? "bg-white/[0.02]" : ""}`}>
        <button onClick={() => setOpen((o) => ({ ...o, [key(i)]: !isOpen }))} aria-expanded={isOpen} className="grid w-full grid-cols-[1fr_auto] items-center gap-4 py-[9px] text-left sm:grid-cols-[minmax(0,330px)_1fr_auto]">
          <span className="text-[13px] font-semibold text-white">{i.title}</span>
          <span className="hidden text-[11.5px] text-neutral-500 sm:block">{showProduct || isOpen ? t(i.product) : ""}</span>
          <ChevronDown className={`h-3.5 w-3.5 text-neutral-500 transition ${isOpen ? "rotate-180" : ""}`} />
        </button>
        {isOpen && <p className="-mt-1 max-w-[440px] pb-3 text-[12.5px] leading-[1.6] text-neutral-400">{i.desc}</p>}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1000px] px-5 pb-24 pt-12 sm:px-8">
      <div className="flex items-start justify-between gap-4">
        <h1 className="text-[34px] font-semibold tracking-[-0.035em] text-white">{t("Roadmap")}</h1>
        <div className="flex gap-4 pt-3 text-[11.5px] text-neutral-400">
          <a href="#changelog" className="underline underline-offset-4 hover:text-white">{t("Changelog")} ↓</a>
          <button
            onClick={() => { navigator.clipboard.writeText(`${location.origin}/roadmap/feed.xml`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
            className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-white"
          >
            {copied && <Check className="h-3 w-3" />} {copied ? t("Copied") : t("Copy feed URL")}
          </button>
        </div>
      </div>
      {next && <a href={`#m-${next.month}`} className="mt-1 block text-[13px] text-neutral-200 hover:text-white">{t("Next up")} {next.date ? dayName(next.date, lang) : monthName(next.month, lang)} ↓</a>}

      <div className="mt-6 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {months.slice(0, 4).map((m, i) => {
          const n = items.filter((x) => x.month === m).length;
          return (
            <a key={m} href={`#m-${m}`} className="flex h-[76px] items-center justify-between gap-2 rounded-[10px] bg-[#141414] px-3.5 text-neutral-300 transition hover:bg-[#1b1b1b]">
              <span>
                <span className="block text-[13px] font-semibold capitalize text-white">{monthName(m, lang)}</span>
                <span className="block text-[11px] text-neutral-500">{t(n === 1 ? "{n} release" : "{n} releases", { n })}</span>
              </span>
              <Art kind={i} />
            </a>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-between border-b border-white/[0.06] pb-3.5">
        <label className="relative inline-flex items-center gap-1 text-[12px] text-neutral-300">
          <select value={product} onChange={(e) => setProduct(e.target.value)} aria-label={t("Product")} className="cursor-pointer appearance-none bg-transparent pr-5 focus:outline-none">
            <option value="all" className="bg-[#141414]">{t("All products")}</option>
            {products.map((p) => <option key={p} value={p} className="bg-[#141414]">{t(p)}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-0 h-3.5 w-3.5" />
        </label>
        <label className="relative inline-flex items-center text-[12px] text-neutral-300">
          <select value={view} onChange={(e) => setView(e.target.value as "timeline" | "list")} aria-label={t("View")} className="cursor-pointer appearance-none bg-transparent pr-5 focus:outline-none">
            <option value="timeline" className="bg-[#141414]">{t("Timeline")}</option>
            <option value="list" className="bg-[#141414]">{t("List")}</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-0 h-3.5 w-3.5" />
        </label>
      </div>

      {view === "timeline" && byMonth.map(({ m, list }) => (
        <section key={m} id={`m-${m}`} className="grid scroll-mt-24 gap-2 border-b border-white/[0.06] py-6 md:grid-cols-[140px_1fr]">
          <div>
            <div className="text-[17px] font-semibold capitalize text-white">{monthName(m, lang)}</div>
            <div className="text-[10.5px] text-neutral-500">{m.slice(0, 4)}</div>
          </div>
          <div>
            {list.map((i) => (
              <div key={key(i)} className="grid grid-cols-[52px_1fr]">
                <span className="pt-[9px] text-[12px] text-neutral-400">{i.date ? dayName(i.date, lang) : ""}</span>
                <Row i={i} />
              </div>
            ))}
          </div>
        </section>
      ))}
      {view === "list" && (
        <section className="border-b border-white/[0.06] py-6 md:pl-[192px]">
          {planned.map((i) => <Row key={key(i)} i={i} showProduct />)}
        </section>
      )}

      {shipped.length > 0 && (
        <section id="changelog" className="grid scroll-mt-24 gap-2 py-6 md:grid-cols-[140px_1fr]">
          <div>
            <div className="text-[17px] font-semibold text-white">{t("Shipped")}</div>
            <div className="text-[10.5px] text-neutral-500">{t("Live today")}</div>
          </div>
          <div className="md:pl-[52px]">
            {(showAll ? shipped : shipped.slice(0, 8)).map((i) => <Row key={key(i)} i={i} showProduct expanded={open[key(i)] === undefined ? true : open[key(i)]} />)}
            {shipped.length > 8 && !showAll && <button onClick={() => setShowAll(true)} className="mt-4 text-[11.5px] text-neutral-300 underline underline-offset-4 hover:text-white">{t("Show all")}</button>}
          </div>
        </section>
      )}
      <p className="mt-6 text-[11.5px] text-neutral-500">{t("Planned items are plans, not promises. Dates can move.")}</p>
    </div>
  );
}

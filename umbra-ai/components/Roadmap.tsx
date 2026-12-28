"use client";
import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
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
    <svg viewBox="0 0 120 70" className="h-[62px] w-[106px] shrink-0" aria-hidden="true">
      {lines.map((d, i) => <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="0.6" />)}
    </svg>
  );
}

export function Roadmap({ items }: { items: RoadmapItem[] }) {
  const { t, lang } = useApp();
  const [product, setProduct] = useState<string>("all");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [showAll, setShowAll] = useState(false);
  const products = [...new Set(items.map((i) => i.product))];
  const shown = items.filter((i) => product === "all" || i.product === product);
  const months = useMemo(() => [...new Set(items.map((i) => i.month))].sort(), [items]);
  const planned = shown.filter((i) => i.status === "planned");
  const shipped = shown.filter((i) => i.status === "shipped");
  const next = items.filter((i) => i.status === "planned").sort((a, b) => (a.date || a.month).localeCompare(b.date || b.month))[0];
  const byMonth = months.map((m) => ({ m, list: planned.filter((i) => i.month === m) })).filter((g) => g.list.length);
  const key = (i: RoadmapItem) => `${i.month}:${i.title}`;

  const Row = ({ i, expanded }: { i: RoadmapItem; expanded?: boolean }) => {
    const isOpen = expanded ?? !!open[key(i)];
    return (
      <div className="border-b border-white/[0.06] last:border-0">
        <button onClick={() => setOpen((o) => ({ ...o, [key(i)]: !isOpen }))} aria-expanded={isOpen} className="grid w-full grid-cols-[1fr_auto] items-center gap-4 py-3.5 text-left sm:grid-cols-[1fr_120px_auto]">
          <span className="text-[14.5px] font-semibold text-white">{i.title}</span>
          <span className="hidden text-[12.5px] text-neutral-500 sm:block">{t(i.product)}</span>
          <ChevronDown className={`h-4 w-4 text-neutral-500 transition ${isOpen ? "rotate-180" : ""}`} />
        </button>
        {isOpen && <p className="-mt-1 max-w-[520px] pb-4 text-[14px] leading-relaxed text-neutral-400">{i.desc}</p>}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1000px] px-5 pb-24 pt-14 sm:px-8">
      <h1 className="text-[40px] font-semibold tracking-[-0.035em] text-white">{t("Roadmap")}</h1>
      {next && <p className="mt-2 text-[15px] text-neutral-300">{t("Next up")} {next.date ? dayName(next.date, lang) : monthName(next.month, lang)} ↓</p>}

      <div className="mt-8 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {months.slice(0, 4).map((m, i) => {
          const n = items.filter((x) => x.month === m).length;
          return (
            <a key={m} href={`#m-${m}`} className="flex items-center justify-between gap-2 rounded-[12px] bg-[#141414] px-4 py-3 text-neutral-300 transition hover:bg-[#1b1b1b]">
              <span>
                <span className="block text-[15px] font-semibold capitalize text-white">{monthName(m, lang)}</span>
                <span className="block text-[12.5px] text-neutral-500">{t(n === 1 ? "{n} release" : "{n} releases", { n })}</span>
              </span>
              <Art kind={i} />
            </a>
          );
        })}
      </div>

      <div className="mt-8 flex items-center justify-between border-b border-white/[0.06] pb-4">
        <label className="relative inline-flex items-center gap-1 text-[14px] text-neutral-300">
          <select value={product} onChange={(e) => setProduct(e.target.value)} aria-label={t("Product")} className="cursor-pointer appearance-none bg-transparent pr-5 focus:outline-none">
            <option value="all" className="bg-[#141414]">{t("All products")}</option>
            {products.map((p) => <option key={p} value={p} className="bg-[#141414]">{t(p)}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-0 h-3.5 w-3.5" />
        </label>
        <span className="text-[13px] text-neutral-500">{t("Timeline")}</span>
      </div>

      {byMonth.map(({ m, list }) => (
        <section key={m} id={`m-${m}`} className="grid scroll-mt-24 gap-2 border-b border-white/[0.06] py-8 md:grid-cols-[200px_1fr]">
          <div>
            <div className="text-[20px] font-semibold capitalize text-white">{monthName(m, lang)}</div>
            <div className="text-[12.5px] text-neutral-500">{m.slice(0, 4)}</div>
          </div>
          <div>
            {list.map((i) => (
              <div key={key(i)} className="grid grid-cols-[64px_1fr] gap-2">
                <span className="pt-3.5 text-[13px] text-neutral-500">{i.date ? dayName(i.date, lang) : ""}</span>
                <Row i={i} />
              </div>
            ))}
          </div>
        </section>
      ))}

      {shipped.length > 0 && (
        <section className="grid gap-2 py-10 md:grid-cols-[200px_1fr]">
          <div>
            <div className="text-[20px] font-semibold text-white">{t("Shipped")}</div>
            <div className="text-[12.5px] text-neutral-500">{t("Live today")}</div>
          </div>
          <div className="pl-0 md:pl-[72px]">
            {(showAll ? shipped : shipped.slice(0, 6)).map((i) => <Row key={key(i)} i={i} expanded={open[key(i)] === undefined ? true : open[key(i)]} />)}
            {shipped.length > 6 && !showAll && <button onClick={() => setShowAll(true)} className="mt-4 text-[13px] text-neutral-300 underline underline-offset-4 hover:text-white">{t("Show all")}</button>}
          </div>
        </section>
      )}
      <p className="mt-6 text-[12.5px] text-neutral-500">{t("Planned items are plans, not promises. Dates can move.")}</p>
    </div>
  );
}

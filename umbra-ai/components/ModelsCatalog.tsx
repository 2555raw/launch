"use client";
import { useMemo, useState } from "react";
import { ChevronDown, Eye, ImageIcon, Lock, Search } from "lucide-react";
import { BrandIcon, brandForModel } from "./BrandIcon";
import { useT } from "./AppState";
import { fmtContext, fmtPrice, groupByMaker, type MakerGroup, makerOf } from "./modelGroups";
import type { ModelInfo } from "./chat/types";

/** Every model the server offers, grouped by maker, with search and maker filters. */
export function ModelsCatalog({ models }: { models: ModelInfo[] }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [maker, setMaker] = useState<string>("all");
  const [more, setMore] = useState(false);
  const [privateOnly, setPrivateOnly] = useState(false);

  const groups = useMemo(() => groupByMaker(models), [models]);
  const makers = groups.filter((g) => !g.local);
  const localCount = models.filter((m) => m.local).length;
  const top = makers.slice(0, 6);
  const rest = makers.slice(6);

  const shown: MakerGroup[] = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return groups
      .filter((g) => (privateOnly ? g.local : maker === "all" || g.key === maker))
      .map((g) => ({
        ...g,
        models: needle ? g.models.filter((m) => `${m.label} ${m.model} ${g.name}`.toLowerCase().includes(needle)) : g.models,
      }))
      .filter((g) => g.models.length);
  }, [groups, q, maker, privateOnly]);

  const chip = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13.5px] font-medium transition ${active ? "bg-white/[0.1] text-white" : "text-neutral-400 hover:bg-white/[0.05] hover:text-white"}`;
  const pick = (k: string) => {
    setMaker(k);
    setPrivateOnly(false);
    setMore(false);
  };

  return (
    <section className="mx-auto max-w-[1180px] px-5 pb-24 pt-14 sm:px-8">
      <h1 className="text-[44px] font-semibold tracking-tightest sm:text-[56px]">{t("Models")}</h1>
      <p className="mt-3 max-w-[520px] text-[15.5px] leading-relaxed text-neutral-400">
        <span className="font-semibold text-white">{t("{n} models", { n: models.length })}</span> {t("across {n} makers.", { n: makers.length })}{" "}
        {localCount > 0 && (
          <>
            <span className="font-semibold text-white">{t("{n} run", { n: localCount })}</span> {t("in Private mode, on Forgotn's own server.")}
          </>
        )}
      </p>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 sm:max-w-[420px]">
          <Search className="h-4 w-4 text-neutral-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search models…")} aria-label={t("Search models…")} className="w-full bg-transparent text-[14.5px] text-white placeholder:text-neutral-500 focus:outline-none" />
        </label>
        {localCount > 0 && (
          <button type="button" onClick={() => { setPrivateOnly((v) => !v); setMaker("all"); }} className={`${chip(privateOnly)} border border-white/[0.08] px-3.5 py-2`}>
            <Lock className="h-3.5 w-3.5" /> {t("Private")} <span className="text-neutral-500">{localCount}</span>
          </button>
        )}
      </div>

      <div className="relative mt-4 flex flex-wrap items-center gap-1">
        <button type="button" onClick={() => pick("all")} className={chip(maker === "all" && !privateOnly)}>{t("All")}</button>
        {top.map((g) => (
          <button key={g.key} type="button" onClick={() => pick(g.key)} className={chip(maker === g.key && !privateOnly)}>
            <BrandIcon label={g.name} brand={g.brand} className="h-3.5 w-3.5" color /> {g.name}
          </button>
        ))}
        {rest.length > 0 && (
          <div className="relative">
            <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className={chip(rest.some((g) => g.key === maker) && !privateOnly)}>
              {rest.find((g) => g.key === maker)?.name || t("More")} <ChevronDown className={`h-3.5 w-3.5 transition ${more ? "rotate-180" : ""}`} />
            </button>
            {more && (
              <div className="absolute left-0 top-full z-20 mt-1.5 max-h-[360px] w-[240px] overflow-y-auto rounded-xl border border-white/[0.08] bg-[#111] p-1.5 shadow-2xl">
                {rest.map((g) => (
                  <button key={g.key} type="button" onClick={() => pick(g.key)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13.5px] text-neutral-300 hover:bg-white/[0.06] hover:text-white">
                    <BrandIcon label={g.name} brand={g.brand} className="h-3.5 w-3.5" color />
                    <span className="flex-1 truncate">{g.name}</span>
                    <span className="text-[12px] text-neutral-500">{g.models.length}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-8 hidden grid-cols-[minmax(0,1fr)_90px_90px_110px_110px] gap-4 border-b border-white/[0.08] px-2 pb-3 text-[12.5px] text-neutral-500 md:grid">
        <span>{t("Model")}</span>
        <span>{t("Features")}</span>
        <span className="text-right">{t("Context")}</span>
        <span className="text-right">{t("In / 1M")}</span>
        <span className="text-right">{t("Out / 1M")}</span>
      </div>

      {shown.map((g) => (
        <div key={g.key} className="mt-8">
          <h2 className="flex items-center gap-2.5 px-2 text-[17px] font-semibold">
            <BrandIcon label={g.name} brand={g.local ? "qwen" : g.brand} className="h-[18px] w-[18px]" color />
            {g.local ? t("Private · runs on Forgotn") : g.name}
            <span className="text-[13px] font-normal text-neutral-500">{g.models.length}</span>
          </h2>
          <ul className="mt-2">
            {g.models.map((m) => (
              <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-lg px-2 py-2.5 hover:bg-white/[0.03] md:grid-cols-[minmax(0,1fr)_90px_90px_110px_110px]">
                <span className="flex min-w-0 items-center gap-3">
                  <BrandIcon label={makerOf(m).name} brand={brandForModel(m.provider, m.model)} className="h-4 w-4 shrink-0" color />
                  <span className="min-w-0">
                    <span className="block truncate text-[14.5px] font-medium text-white">{m.label}</span>
                    <span className="block truncate text-[12px] text-neutral-500">{g.local ? t("Never leaves Forgotn's server") : m.model}</span>
                  </span>
                </span>
                <span className="flex items-center gap-2 text-neutral-500">
                  {m.local && <Lock className="h-3.5 w-3.5 text-emerald-300/80" aria-label={t("Private")} />}
                  {m.vision && <span title={t("Reads images")}><Eye className="h-3.5 w-3.5" aria-label={t("Reads images")} /></span>}
                  {m.imageOut && <span title={t("Makes images")}><ImageIcon className="h-3.5 w-3.5 text-sky-300/90" aria-label={t("Makes images")} /></span>}
                </span>
                <span className="hidden text-right font-mono text-[13px] text-neutral-300 md:block">{fmtContext(m.context)}</span>
                <span className="hidden text-right font-mono text-[13px] text-neutral-300 md:block">{m.local ? t("Free") : t(fmtPrice(m.priceIn))}</span>
                <span className="hidden text-right font-mono text-[13px] text-neutral-300 md:block">{m.local ? t("Free") : t(fmtPrice(m.priceOut))}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!shown.length && <p className="mt-10 text-center text-[14px] text-neutral-500">{t("No results.")}</p>}
    </section>
  );
}

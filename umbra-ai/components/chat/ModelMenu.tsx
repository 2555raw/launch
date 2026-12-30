"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, ChevronUp, Search, Sparkles } from "lucide-react";
import { BrandIcon, brandForModel, brandForProvider } from "../BrandIcon";
import type { ModelInfo } from "./types";
import { useT } from "../AppState";

const PROVIDER_NAMES: Record<string, string> = { local: "Built-in engine", ollama: "Ollama", anthropic: "Anthropic", openai: "OpenAI-compatible" };

/** Model picker: models grouped by provider, a "local only" switch and search. */
export function ModelMenu({ models, value, privateOnly, onChange, onPrivateChange }: { models: ModelInfo[]; value: string; privateOnly: boolean; onChange: (v: string) => void; onPrivateChange?: (v: boolean) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open]);
  useEffect(() => {
    if (!open) { setGroup(null); setQ(""); }
  }, [open]);

  const groups = useMemo(() => {
    const m = new Map<string, ModelInfo[]>();
    for (const x of models) m.set(x.provider, [...(m.get(x.provider) || []), x]);
    return [...m.entries()].map(([id, list]) => ({ id, name: t(PROVIDER_NAMES[id] || id), list }));
  }, [models, t]);
  const found = q.trim() ? models.filter((m) => m.label.toLowerCase().includes(q.trim().toLowerCase())) : null;
  const current = models.find((m) => m.id === value);
  const label = value === "auto" ? t("Auto") : current?.label || t("Auto");
  const pick = (id: string) => { onChange(id); setOpen(false); };
  const sub = groups.find((g) => g.id === group);

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open} className="inline-flex max-w-[200px] items-center gap-1.5 rounded-lg px-2 py-1.5 text-[14px] font-medium text-fg/90 hover:bg-raised">
        {current && value !== "auto" && <BrandIcon brand={brandForModel(current.provider, current.model)} className="h-3.5 w-3.5 shrink-0" color />}
        <span className="truncate">{label}</span> <ChevronUp className={`h-3.5 w-3.5 shrink-0 text-muted transition ${open ? "" : "rotate-180"}`} />
      </button>
      {open && (
        <div className="absolute bottom-full right-0 z-30 mb-2 animate-fadeUp">
          <div role="listbox" className="w-[340px] max-w-[88vw] overflow-hidden rounded-[14px] border border-line bg-surface shadow-2xl">
            <div className="max-h-[320px] overflow-y-auto p-1.5">
              {!found && (
                <>
                  <Row selected={value === "auto"} onClick={() => pick("auto")} icon={<Sparkles className="h-4 w-4 text-muted" />} title={t("Auto")} hint={privateOnly ? t("Best local model") : t("Local first")} />
                  <div className="px-2.5 pb-1 pt-2.5 text-[12.5px] text-faint">{t("All models")}</div>
                  {groups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onMouseEnter={() => setGroup(g.id)}
                      onClick={() => setGroup(group === g.id ? null : g.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[14px] font-medium text-fg ${group === g.id ? "bg-raised" : "hover:bg-raised"}`}
                    >
                      <BrandIcon brand={g.id === "local" ? "qwen" : brandForProvider(g.id, g.name)} className="h-4 w-4" color />
                      <span className="flex-1 truncate">{g.name}</span>
                      <span className="text-[12.5px] text-muted">{g.list.length}</span>
                      <ChevronRight className="h-3.5 w-3.5 text-muted" />
                    </button>
                  ))}
                  {!models.length && <p className="px-2.5 py-2 text-[12.5px] text-muted">{t("No models are configured on the server.")}</p>}
                </>
              )}
              {found && found.map((m) => <ModelRow key={m.id} m={m} value={value} privateOnly={privateOnly} onPick={pick} />)}
              {found && !found.length && <p className="px-2.5 py-2 text-[12.5px] text-muted">{t("No results.")}</p>}
            </div>
            {onPrivateChange && (
              <label className="flex cursor-pointer items-center justify-between border-t border-line px-3 py-2.5 text-[14px] text-fg">
                {t("Only models that run here")}
                <input type="checkbox" className="peer sr-only" checked={privateOnly} onChange={(e) => onPrivateChange(e.target.checked)} />
                <span className="relative h-[18px] w-8 rounded-full bg-raised transition peer-checked:bg-[#5b86d6] after:absolute after:left-[3px] after:top-[3px] after:h-3 after:w-3 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-[14px]" />
              </label>
            )}
            <div className="flex items-center gap-2 border-t border-line px-3 py-2.5">
              <Search className="h-3.5 w-3.5 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search models…")} aria-label={t("Search models…")} className="w-full bg-transparent text-[14px] text-fg placeholder:text-muted focus:outline-none" />
            </div>
          </div>
          {sub && !found && (
            <div className="absolute bottom-[96px] right-full mr-1.5 hidden max-h-[60vh] w-[280px] overflow-y-auto rounded-[14px] border border-line bg-surface p-1.5 shadow-2xl sm:block">
              {sub.list.map((m) => <ModelRow key={m.id} m={m} value={value} privateOnly={privateOnly} onPick={pick} />)}
            </div>
          )}
          {sub && !found && (
            <div className="mt-1.5 max-h-[45vh] overflow-y-auto rounded-[14px] border border-line bg-surface p-1.5 shadow-2xl sm:hidden">
              {sub.list.map((m) => <ModelRow key={m.id} m={m} value={value} privateOnly={privateOnly} onPick={pick} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ModelRow({ m, value, privateOnly, onPick }: { m: ModelInfo; value: string; privateOnly: boolean; onPick: (id: string) => void }) {
  const t = useT();
  const blocked = privateOnly && !m.local;
  return (
    <Row
      selected={value === m.id}
      disabled={blocked}
      onClick={() => onPick(m.id)}
      icon={<BrandIcon brand={brandForModel(m.provider, m.model)} className="h-4 w-4" color={!blocked} />}
      title={m.label}
      hint={`${m.local ? t("Local") : t("External")}${m.vision ? ` · ${t("images")}` : ""}${blocked ? ` · ${t("turn off Private to use it")}` : ""}`}
    />
  );
}

function Row({ selected, disabled, onClick, icon, title, hint }: { selected: boolean; disabled?: boolean; onClick: () => void; icon: React.ReactNode; title: string; hint: string }) {
  return (
    <button type="button" role="option" aria-selected={selected} disabled={disabled} onClick={onClick} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left disabled:cursor-not-allowed disabled:opacity-45 ${selected ? "bg-raised" : "hover:bg-raised"}`}>
      <span className="grid h-5 w-5 place-items-center">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-fg">{title}</span>
        <span className="block truncate text-[12px] text-muted">{hint}</span>
      </span>
      {selected && <Check className="h-4 w-4 text-fg" />}
    </button>
  );
}

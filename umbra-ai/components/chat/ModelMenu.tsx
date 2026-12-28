"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Lock } from "lucide-react";
import { BrandIcon, brandForModel } from "../BrandIcon";
import type { ModelInfo } from "./types";
import { useT } from "../AppState";

export function ModelMenu({ models, value, privateOnly, onChange }: { models: ModelInfo[]; value: string; privateOnly: boolean; onChange: (v: string) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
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
  const current = models.find((m) => m.id === value);
  const label = value === "auto" ? t("Auto") : current?.label || t("Auto");
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open} className="inline-flex max-w-[160px] items-center gap-1.5 rounded-lg px-2 py-1.5 text-[14px] text-fg/90 hover:bg-raised">
        <span className="truncate">{label}</span> <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted" />
      </button>
      {open && (
        <div role="listbox" className="absolute bottom-full right-0 z-30 mb-2 w-[300px] max-w-[85vw] rounded-2xl border border-line bg-surface p-1.5 shadow-2xl animate-fadeUp">
          <Item selected={value === "auto"} onClick={() => { onChange("auto"); setOpen(false); }} title={t("Auto")} desc={privateOnly ? t("The best local model available") : t("Local first; external if there is none")} />
          {models.length === 0 && <p className="px-3 py-2 text-[12.5px] text-muted">{t("No models are configured on the server.")}</p>}
          {models.map((m) => {
            const blocked = privateOnly && !m.local;
            return (
              <Item
                key={m.id}
                selected={value === m.id}
                disabled={blocked}
                onClick={() => { onChange(m.id); setOpen(false); }}
                icon={<BrandIcon brand={brandForModel(m.provider, m.model)} className="h-4 w-4" color={!blocked} />}
                title={m.label}
                desc={`${m.local ? t("Local") : t("External")}${m.vision ? ` · ${t("images")}` : ""}${blocked ? ` · ${t("turn off Private to use it")}` : ""}`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function Item({ selected, disabled, onClick, icon, title, desc }: { selected: boolean; disabled?: boolean; onClick: () => void; icon?: React.ReactNode; title: string; desc: string }) {
  return (
    <button type="button" role="option" aria-selected={selected} disabled={disabled} onClick={onClick} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-raised disabled:cursor-not-allowed disabled:opacity-45">
      <span className="grid h-5 w-5 place-items-center text-muted">{icon ?? <Lock className="h-3.5 w-3.5" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] text-fg">{title}</span>
        <span className="block truncate text-[11.5px] text-faint">{desc}</span>
      </span>
      {selected && <Check className="h-4 w-4 text-fg" />}
    </button>
  );
}

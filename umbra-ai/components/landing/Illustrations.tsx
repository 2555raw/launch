"use client";
import { ArrowUp, FileText, Image as ImageIcon, Lock, MessageSquare, Plus, Trash2 } from "lucide-react";
import { BrandIcon } from "../BrandIcon";
import { useT } from "../AppState";

/* Static pictures of the product for the landing page. Not interactive. */

export function ModelPickerArt() {
  const t = useT();
  const rows = [
    ["local", "Built-in engine · qwen2.5-0.5b", "local", true],
    ["ollama", "Ollama · llama3.2", "local", true],
    ["claude", "Claude Opus 5.6", "external", false],
    ["openai", "GPT · OpenAI", "external", false],
    ["mistral", "Mistral Large · OpenRouter", "external", false],
  ] as const;
  return (
    <div aria-hidden="true" className="pointer-events-none relative w-full max-w-[560px]">
      <div className="rounded-2xl border border-white/[0.09] bg-[#121212]/95 p-2 shadow-2xl backdrop-blur-xl">
        {rows.map(([b, l, tag, ok], i) => (
          <div key={l} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] ${i === 0 ? "bg-white/[0.06] text-white" : ok ? "text-neutral-200" : "text-neutral-500"}`}>
            <BrandIcon brand={b} className="h-4 w-4" color={ok} />
            {t(l)}
            <span className={`ml-auto rounded-md px-1.5 py-0.5 text-[11px] ${tag === "local" ? "bg-emerald-400/10 text-emerald-300" : "bg-white/[0.05] text-neutral-500"}`}>{tag === "local" ? t("local") : t("blocked in Private")}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/[0.09] bg-[#161616]/95 px-3 py-2.5 shadow-2xl backdrop-blur-xl">
        <Plus className="h-4 w-4 text-neutral-500" />
        <span className="inline-flex items-center gap-1 rounded-md bg-priv px-2 py-1 text-[12.5px] text-privfg"><Lock className="h-3 w-3" /> {t("Private")}</span>
        <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.09] px-2 py-1 text-[12.5px] text-neutral-300"><MessageSquare className="h-3 w-3" /> {t("Direct")}</span>
        <span className="ml-auto text-[12.5px] text-neutral-300">{t("Auto")}</span>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-black"><ArrowUp className="h-4 w-4" /></span>
      </div>
    </div>
  );
}

export function FilesArt() {
  const t = useT();
  return (
    <div aria-hidden="true" className="pointer-events-none grid w-full max-w-[640px] gap-3 sm:grid-cols-[230px_1fr]">
      <div className="self-end rounded-2xl border border-white/[0.09] bg-[#121212]/95 p-3.5 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-2 rounded-lg bg-white/[0.05] p-2 text-[12px] text-neutral-200"><FileText className="h-4 w-4 text-[#679ff3]" /> {t("rental-contract.pdf")}<span className="ml-auto text-neutral-500">{t("12 pages")}</span></div>
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-white/[0.05] p-2 text-[12px] text-neutral-200"><ImageIcon className="h-4 w-4 text-[#8fb4ff]" /> {t("invoice.jpg")}<span className="ml-auto text-neutral-500">{t("in RAM")}</span></div>
        <p className="mt-3 text-[12px] text-neutral-400">{t("Summarize the clauses that could cost me money.")}</p>
      </div>
      <div className="rounded-2xl border border-white/[0.09] bg-[#121212]/95 p-5 shadow-2xl backdrop-blur-xl">
        <div className="text-[11px] uppercase tracking-wider text-neutral-500">{t("Answer")}</div>
        <div className="mt-2 text-[22px] font-medium leading-tight tracking-[-0.02em] text-white">{t("3 clauses could cost you money.")}</div>
        <ul className="mt-3 space-y-1.5 text-[13px] text-neutral-300">
          <li>· {t("A 2-month penalty if you leave within the first year.")}</li>
          <li>· {t("Repairs under $150 are on you.")}</li>
          <li>· {t("Yearly rent increase tied to inflation, with no cap.")}</li>
        </ul>
        <p className="mt-3 text-[11.5px] text-neutral-500">{t("The files were read in memory and discarded.")}</p>
      </div>
    </div>
  );
}

export function WipeArt() {
  const t = useT();
  const rows = ["Permanent memory", "Persistent history", "Autosave", "Conversation analytics"];
  return (
    <div aria-hidden="true" className="pointer-events-none w-full max-w-[420px] rounded-2xl border border-white/[0.09] bg-[#121212]/95 p-4 shadow-2xl backdrop-blur-xl">
      <div className="text-[14px] font-semibold text-white">{t("Privacy")}</div>
      <div className="mt-3 space-y-2">
        {rows.map((r) => (
          <div key={r} className="flex items-center justify-between text-[13px] text-neutral-300">
            {t(r)}
            <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11.5px] text-neutral-400">{t("off")}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-[#e5484d] py-2.5 text-[13px] font-semibold tracking-wide text-white"><Trash2 className="h-4 w-4" /> {t("WIPE THE WHOLE SESSION")}</div>
    </div>
  );
}

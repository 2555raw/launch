"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandIcon, brandForModel, type Brand } from "../BrandIcon";
import { useT } from "../AppState";

type M = { id: string; provider: string; model: string; label: string; local: boolean };

const ROW: [Brand, string][] = [
  ["anthropic", "Anthropic"],
  ["openai", "OpenAI"],
  ["google", "Google"],
  ["xai", "xAI"],
  ["deepseek", "DeepSeek"],
  ["mistral", "Mistral AI"],
  ["qwen", "Qwen"],
  ["moonshot", "Moonshot AI"],
];

const SUPPORTED: [Brand, string][] = [
  ["anthropic", "Anthropic"],
  ["openai", "OpenAI"],
  ["ollama", "Ollama"],
  ["meta", "Meta Llama"],
  ["qwen", "Qwen"],
  ["mistral", "Mistral AI"],
  ["deepseek", "DeepSeek"],
  ["gemma", "Gemma"],
  ["openrouter", "OpenRouter"],
  ["groq", "Groq"],
  ["together", "Together AI"],
  ["lmstudio", "LM Studio"],
  ["vllm", "vLLM"],
  ["huggingface", "Hugging Face"],
  ["microsoft", "Phi"],
  ["nvidia", "Nemotron"],
];

/** The models this server really has right now, plus the families it can run. */
export function ModelsRow() {
  const t = useT();
  const [models, setModels] = useState<M[] | null>(null);
  useEffect(() => {
    fetch("/api/models").then((r) => r.json()).then((j) => setModels(j.models || [])).catch(() => setModels([]));
  }, []);
  return (
    <div id="models" className="mx-auto max-w-[1100px] scroll-mt-24 px-5 text-center">
      <p className="text-[14px] text-neutral-400">{t("Every major model family, in one place.")}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
        {ROW.map(([b, l]) => (
          <span key={b} className="inline-flex items-center gap-2 text-[15px] font-medium text-neutral-300">
            <BrandIcon brand={b} className="h-[18px] w-[18px]" color={b !== "anthropic" && b !== "openai" && b !== "xai"} /> {l}
          </span>
        ))}
      </div>
      {models && models.length > 0 && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {models.map((m) => (
            <span key={m.id} className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[12.5px] text-neutral-300">
              <BrandIcon brand={brandForModel(m.provider, m.model)} className="h-3.5 w-3.5" color />
              {m.label}
              <span className={`text-[11px] ${m.local ? "text-emerald-300/80" : "text-amber-300/80"}`}>{m.local ? t("running here") : t("external")}</span>
            </span>
          ))}
        </div>
      )}
      <Link href="/docs#models" className="mt-8 inline-flex items-center gap-1.5 text-[14px] font-semibold text-white hover:underline">{t("Explore all models")} →</Link>
    </div>
  );
}

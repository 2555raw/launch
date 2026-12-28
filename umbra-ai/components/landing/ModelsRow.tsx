"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandIcon, brandForModel, type Brand } from "../BrandIcon";

type M = { id: string; provider: string; model: string; label: string; local: boolean };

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
  const [models, setModels] = useState<M[] | null>(null);
  useEffect(() => {
    fetch("/api/models").then((r) => r.json()).then((j) => setModels(j.models || [])).catch(() => setModels([]));
  }, []);
  return (
    <div id="modelos" className="mx-auto max-w-[1100px] scroll-mt-24 px-5 text-center">
      <p className="text-[13px] text-neutral-400">
        {models === null ? "Comprobando modelos…" : models.length ? `${models.length} ${models.length === 1 ? "modelo disponible" : "modelos disponibles"} en este servidor` : "Ningún modelo configurado todavía"}
      </p>
      {models && models.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {models.map((m) => (
            <span key={m.id} className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[13px] text-neutral-200">
              <BrandIcon brand={brandForModel(m.provider, m.model)} className="h-3.5 w-3.5" color />
              {m.label}
              <span className={`text-[11px] ${m.local ? "text-emerald-300/80" : "text-amber-300/80"}`}>{m.local ? "local" : "externo"}</span>
            </span>
          ))}
        </div>
      )}
      <div className="relative mt-8 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
        <div className="flex w-max animate-scroll gap-10 hover:[animation-play-state:paused]">
          {[...SUPPORTED, ...SUPPORTED].map(([b, l], i) => (
            <span key={i} className="inline-flex items-center gap-2 text-[14px] font-medium text-neutral-300" aria-hidden={i >= SUPPORTED.length}>
              <BrandIcon brand={b} className="h-[18px] w-[18px]" color /> {l}
            </span>
          ))}
        </div>
      </div>
      <Link href="/docs#modelos" className="mt-7 inline-block text-[13px] text-neutral-300 hover:text-white">Cómo añadir modelos →</Link>
    </div>
  );
}

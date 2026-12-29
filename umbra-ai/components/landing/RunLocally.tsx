"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { BrandIcon } from "../BrandIcon";
import { useT } from "../AppState";

const TABS = {
  ollama: {
    label: "Ollama",
    brand: "ollama" as const,
    code: `# 1. Install Ollama and pull a model
curl -fsSL https://ollama.com/install.sh | sh
ollama pull qwen2.5:7b

# 2. Point Forgotn at Ollama
echo 'OLLAMA_URL=http://127.0.0.1:11434' >> .env

# 3. Start
npm run build && npm start`,
  },
  embedded: {
    label: "Built-in engine",
    brand: "local" as const,
    code: `# Nothing else to install: llama.cpp inside the app
mkdir -p models
curl -L -o models/qwen2.5-0.5b-instruct-q4_k_m.gguf \\
  https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf

echo 'EMBEDDED_MODEL_PATH=./models/qwen2.5-0.5b-instruct-q4_k_m.gguf' >> .env
npm run build && npm start`,
  },
  api: {
    label: "External API",
    brand: "anthropic" as const,
    code: `# Optional. Turn off "Private" in the chat to use them.
# Keys live only on the server.
ANTHROPIC_API_KEY=...          # Claude
OPENAI_COMPAT_BASE_URL=https://openrouter.ai/api/v1
OPENAI_COMPAT_API_KEY=...
OPENAI_COMPAT_MODELS=meta-llama/llama-3.3-70b-instruct`,
  },
};

export function RunLocally() {
  const tr = useT();
  const [tab, setTab] = useState<keyof typeof TABS>("ollama");
  const [copied, setCopied] = useState(false);
  const t = TABS[tab];
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0f0f0f]/95 shadow-2xl backdrop-blur">
      <div className="flex items-center gap-1 border-b border-white/[0.06] px-3 py-2">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((k) => (
          <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px] transition ${tab === k ? "bg-white/[0.08] text-white" : "text-neutral-400 hover:text-white"}`}>
            <BrandIcon brand={TABS[k].brand} className="h-3.5 w-3.5" /> {tr(TABS[k].label)}
          </button>
        ))}
        <button
          onClick={async () => { await navigator.clipboard.writeText(t.code); setCopied(true); setTimeout(() => setCopied(false), 1400); }}
          className="ml-auto rounded-md p-1.5 text-neutral-400 hover:bg-white/5 hover:text-white" aria-label={tr("Copy")}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
      <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-[1.75] text-neutral-300">
        {t.code.split("\n").map((l, i) => (
          <div key={i} className="flex gap-4">
            <span className="w-4 shrink-0 select-none text-right text-neutral-600">{i + 1}</span>
            <span className={l.startsWith("#") ? "text-neutral-500" : ""}>{l || " "}</span>
          </div>
        ))}
      </pre>
    </div>
  );
}

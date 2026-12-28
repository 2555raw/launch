import {
  siAnthropic,
  siClaude,
  siDeepseek,
  siEthereum,
  siGooglegemini,
  siHuggingface,
  siLmstudio,
  siMeta,
  siMistralai,
  siNvidia,
  siOllama,
  siOpenrouter,
  siQwen,
  siSolana,
} from "simple-icons";
import { Cpu, Server } from "lucide-react";

/** Real brand marks (Simple Icons, CC0), used to name the providers and model families this app works with. */
const ICONS = {
  anthropic: siAnthropic,
  claude: siClaude,
  deepseek: siDeepseek,
  ethereum: siEthereum,
  gemma: siGooglegemini,
  huggingface: siHuggingface,
  lmstudio: siLmstudio,
  meta: siMeta,
  mistral: siMistralai,
  nvidia: siNvidia,
  ollama: siOllama,
  openrouter: siOpenrouter,
  qwen: siQwen,
  solana: siSolana,
} as const;

export type Brand = keyof typeof ICONS | "local" | "api";

export function BrandIcon({ brand, className = "h-4 w-4", color = false }: { brand: Brand; className?: string; color?: boolean }) {
  if (brand === "local") return <Cpu className={className} aria-hidden="true" />;
  if (brand === "api") return <Server className={className} aria-hidden="true" />;
  const icon = ICONS[brand];
  const fill = color && !["000000", "191919", "181717"].includes(icon.hex) ? `#${icon.hex}` : "currentColor";
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill={fill}>
      <path d={icon.path} />
    </svg>
  );
}

/** Guesses the family of a model from its name, for its logo. */
export function brandForModel(provider: string, model: string): Brand {
  const n = model.toLowerCase();
  if (n.includes("claude") || provider === "anthropic") return "claude";
  if (n.includes("qwen") || n.includes("qwq")) return "qwen";
  if (n.includes("llama")) return "meta";
  if (n.includes("mistral") || n.includes("mixtral") || n.includes("codestral") || n.includes("ministral")) return "mistral";
  if (n.includes("deepseek")) return "deepseek";
  if (n.includes("gemma") || n.includes("gemini")) return "gemma";
  if (n.includes("nemotron")) return "nvidia";
  if (provider === "ollama") return "ollama";
  if (provider === "local") return "local";
  return "api";
}

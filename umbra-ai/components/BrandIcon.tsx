import { siEthereum, siSolana } from "simple-icons";
import { Cpu, Server } from "lucide-react";
import { BRANDS } from "./brands.generated";

/**
 * Official brand marks of the providers and model families this app works
 * with (LobeHub icons, MIT; Ethereum/Solana from Simple Icons, CC0). Static,
 * trusted SVG markup shipped with the app.
 */
export type Brand = keyof typeof BRANDS | "ethereum" | "solana" | "local" | "api";

export function BrandIcon({ brand, className = "h-4 w-4", color = false }: { brand: Brand; className?: string; color?: boolean }) {
  if (brand === "local") return <Cpu className={className} aria-hidden="true" />;
  if (brand === "api") return <Server className={className} aria-hidden="true" />;
  if (brand === "ethereum" || brand === "solana") {
    const icon = brand === "ethereum" ? siEthereum : siSolana;
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill={color && brand === "solana" ? `#${icon.hex}` : "currentColor"}>
        <path d={icon.path} />
      </svg>
    );
  }
  const b = BRANDS[brand];
  const v = (color && b?.color) || b?.mono;
  if (!v) return <Server className={className} aria-hidden="true" />;
  return (
    <svg
      viewBox={v.vb}
      className={className}
      aria-hidden="true"
      fill="currentColor"
      fillRule="evenodd"
      dangerouslySetInnerHTML={{ __html: v.body }}
    />
  );
}

/** Picks the logo for a model from its name (and provider). */
export function brandForModel(provider: string, model: string): Brand {
  const n = model.toLowerCase();
  if (n.includes("claude") || provider === "anthropic") return "claude";
  if (/(^|[/:-])(gpt|o1|o3|o4|chatgpt)|openai\//.test(n) || n.startsWith("gpt")) return "openai";
  if (n.includes("qwen") || n.includes("qwq")) return "qwen";
  if (n.includes("llama")) return "meta";
  if (/mistral|mixtral|codestral|ministral|magistral|devstral/.test(n)) return "mistral";
  if (n.includes("deepseek")) return "deepseek";
  if (n.includes("gemma")) return "gemma";
  if (n.includes("gemini")) return "gemini";
  if (n.includes("grok")) return "grok";
  if (n.includes("phi")) return "microsoft";
  if (n.includes("command") || n.includes("cohere") || n.includes("aya")) return "cohere";
  if (n.includes("nemotron") || n.includes("nvidia")) return "nvidia";
  if (n.includes("sonar") || n.includes("perplexity")) return "perplexity";
  if (provider === "ollama") return "ollama";
  if (provider === "local") return "local";
  return "api";
}

/** Logo for a provider itself (privacy panel, provider lists). */
export function brandForProvider(id: string, label = ""): Brand {
  const l = label.toLowerCase();
  if (id === "anthropic") return "anthropic";
  if (id === "ollama") return "ollama";
  if (id === "local") return "local";
  if (l.includes("openrouter")) return "openrouter";
  if (l.includes("openai")) return "openai";
  if (l.includes("groq")) return "groq";
  if (l.includes("together")) return "together";
  if (l.includes("lm studio") || l.includes("lmstudio") || l.includes(":1234")) return "lmstudio";
  if (l.includes("vllm")) return "vllm";
  if (l.includes("x.ai") || l.includes("xai")) return "xai";
  return id === "openai" ? "openai" : "api";
}

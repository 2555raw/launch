import { siEthereum, siSolana } from "simple-icons";
import { Cpu, Server } from "lucide-react";
import { BRANDS } from "./brands.generated";

/**
 * Official brand marks of the providers and model families this app works
 * with (LobeHub icons, MIT; Ethereum/Solana from Simple Icons, CC0). Static,
 * trusted SVG markup shipped with the app.
 */
export type Brand = keyof typeof BRANDS | "ethereum" | "solana" | "local" | "api";

/** For makers with no published mark: their initial on a color picked from the name. */
function Monogram({ label, className }: { label: string; className: string }) {
  let h = 0;
  for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect width="24" height="24" rx="6" fill={`hsl(${hue} 55% 42%)`} />
      <text x="12" y="16.5" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">
        {label.replace(/^[^A-Za-z0-9]+/, "").charAt(0).toUpperCase() || "?"}
      </text>
    </svg>
  );
}

export function BrandIcon({ brand, className = "h-4 w-4", color = false, label }: { brand: Brand; className?: string; color?: boolean; label?: string }) {
  if (brand === "local") return <Cpu className={className} aria-hidden="true" />;
  if (brand === "api") return label ? <Monogram label={label} className={className} /> : <Server className={className} aria-hidden="true" />;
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
/** Model makers as named in "maker/model" ids (OpenRouter and similar). */
const MAKERS: Record<string, Brand> = {
  openai: "openai", anthropic: "claude", qwen: "qwen", mistralai: "mistral", deepseek: "deepseek", "z-ai": "zai", zhipuai: "zai",
  meta: "meta", "meta-llama": "meta", moonshotai: "kimi", nvidia: "nvidia", "x-ai": "grok", tencent: "hunyuan", amazon: "nova",
  openrouter: "openrouter", minimax: "minimax", "aion-labs": "aionlabs", cohere: "cohere", perplexity: "perplexity", inclusionai: "ling",
  xiaomi: "xiaomimimo", upstage: "upstage", liquid: "liquid", "bytedance-seed": "doubao", bytedance: "bytedance", morph: "morph",
  stepfun: "stepfun", "stepfun-ai": "stepfun", baidu: "wenxin", rekaai: "reka", relace: "relace", perceptron: "perceptron", reflection: "reflection",
  fireworks: "fireworks", "ibm-granite": "ibm", ibm: "ibm", cognitivecomputations: "dolphin", microsoft: "microsoft", typesafe: "typesafeai",
  sakana: "sakana", "arcee-ai": "arcee", nousresearch: "nousresearch", ai21: "ai21", inception: "inception", inflection: "inflection",
  baichuan: "baichuan", "01-ai": "yi", google: "gemini",
};

export function brandForModel(provider: string, model: string): Brand {
  const n = model.toLowerCase();
  const maker = n.includes("/") ? n.split("/")[0].replace(/^~/, "") : "";
  if (maker === "google" && n.includes("gemma")) return "gemma";
  if (maker && MAKERS[maker]) return MAKERS[maker];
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

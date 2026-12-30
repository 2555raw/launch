import { brandForModel, type Brand } from "./BrandIcon";
import type { ModelInfo } from "./chat/types";

const BRAND_NAMES: Partial<Record<Brand, string>> = {
  claude: "Anthropic", anthropic: "Anthropic", openai: "OpenAI", gemini: "Google", gemma: "Google", google: "Google", grok: "xAI", xai: "xAI",
  deepseek: "DeepSeek", meta: "Meta", mistral: "Mistral", qwen: "Qwen", kimi: "MoonshotAI", moonshot: "MoonshotAI", zai: "Z.ai",
  nvidia: "NVIDIA", microsoft: "Microsoft", cohere: "Cohere", perplexity: "Perplexity", minimax: "MiniMax", hunyuan: "Tencent", nova: "Amazon",
  ollama: "Ollama", openrouter: "OpenRouter",
};

/** Big makers first, in this order; the rest follow by number of models. */
const ORDER = ["OpenAI", "Anthropic", "Google", "xAI", "DeepSeek", "Meta", "Mistral", "Qwen", "MoonshotAI", "Z.ai"];

export type MakerGroup = { key: string; name: string; brand: Brand; local: boolean; models: ModelInfo[] };

export function makerOf(m: ModelInfo): { key: string; name: string; brand: Brand } {
  const brand = brandForModel(m.provider, m.model);
  const raw = m.maker || BRAND_NAMES[brand] || (m.model.includes("/") ? m.model.split("/")[0].replace(/^~/, "") : "Other");
  const name = raw.replace(/\s+AI$/i, "").replace(/^Mistral.*$/i, "Mistral").replace(/^Moonshot.*$/i, "MoonshotAI");
  return { key: name.toLowerCase(), name, brand };
}

/** Groups models by who made them. Models that run on this server come first, in their own group. */
export function groupByMaker(models: ModelInfo[]): MakerGroup[] {
  const local: ModelInfo[] = [];
  const map = new Map<string, MakerGroup>();
  for (const m of models) {
    if (m.local) {
      local.push(m);
      continue;
    }
    const k = makerOf(m);
    const g = map.get(k.key) || { key: k.key, name: k.name, brand: k.brand, local: false, models: [] };
    g.models.push(m);
    map.set(k.key, g);
  }
  const rank = (g: MakerGroup) => {
    const i = ORDER.indexOf(g.name);
    return i < 0 ? ORDER.length : i;
  };
  const groups = [...map.values()].sort((a, b) => rank(a) - rank(b) || b.models.length - a.models.length || a.name.localeCompare(b.name));
  // Newest-looking names first (higher version numbers sort first).
  for (const g of groups) g.models.sort((a, b) => b.label.localeCompare(a.label, undefined, { numeric: true }));
  if (local.length) groups.unshift({ key: "local", name: "Private", brand: "local", local: true, models: local });
  return groups;
}

export function fmtContext(n?: number) {
  if (!n) return "—";
  if (n >= 1_000_000) return `${Number((n / 1_000_000).toFixed(1))}M`;
  return `${Math.round(n / 1000)}K`;
}

export function fmtPrice(v?: number) {
  if (v == null) return "—";
  if (v === 0) return "Free";
  if (v < 0.1) return `$${Number(v.toFixed(3))}`;
  if (v < 10) return `$${v.toFixed(2)}`;
  return `$${v.toFixed(0)}`;
}

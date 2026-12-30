import "server-only";
import { anthropicProvider } from "./anthropic";
import { embeddedProvider } from "./embedded";
import { ollamaProvider } from "./ollama";
import { openaiCompatProvider } from "./openai-compatible";
import type { ModelInfo, Provider } from "./types";

/**
 * Interchangeable providers. Order = preference for "Auto": local first.
 * To add a provider, implement `Provider` (lib/ai/types.ts) and list it here;
 * the frontend reads models from /api/models and needs no change.
 */
export const providers: Provider[] = [embeddedProvider, ollamaProvider, openaiCompatProvider, anthropicProvider];

let cache: { at: number; models: ModelInfo[] } | null = null;

export async function listModels(force = false): Promise<ModelInfo[]> {
  if (!force && cache && Date.now() - cache.at < (cache.models.length > 1 ? 300_000 : 15_000)) return cache.models;
  const all = await Promise.all(providers.filter((p) => p.configured()).map((p) => p.listModels().catch(() => [])));
  const models = all.flat();
  cache = { at: Date.now(), models };
  return models;
}

export function providerById(id: string) {
  return providers.find((p) => p.id === id);
}

export async function resolveModel(requested: string, opts: { privateOnly: boolean; needsVision: boolean }) {
  const models = await listModels();
  const allowed = models.filter((m) => (!opts.privateOnly || m.local) && (!opts.needsVision || m.vision));
  if (requested && requested !== "auto") {
    const m = models.find((x) => x.id === requested);
    if (!m) return { error: "That model is not available on this server." } as const;
    if (opts.privateOnly && !m.local)
      return { error: "Private mode only allows local models. Turn it off to use an external provider." } as const;
    if (opts.needsVision && !m.vision) return { error: "This model does not support images." } as const;
    return { model: m } as const;
  }
  const pick = allowed.sort((a, b) => Number(b.local) - Number(a.local))[0];
  if (!pick) {
    if (!models.length) return { error: "No model is configured. See the Models section of the documentation." } as const;
    if (opts.needsVision) return { error: "No available model supports images with these settings." } as const;
    return { error: "There are no local models. Turn off Private mode to use an external one." } as const;
  }
  return { model: pick } as const;
}

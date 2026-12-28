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
  if (!force && cache && Date.now() - cache.at < 15_000) return cache.models;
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
    if (!m) return { error: "Ese modelo no está disponible en este servidor." } as const;
    if (opts.privateOnly && !m.local)
      return { error: "El modo Privado solo permite modelos locales. Desactívalo para usar un proveedor externo." } as const;
    if (opts.needsVision && !m.vision) return { error: "Este modelo no admite imágenes." } as const;
    return { model: m } as const;
  }
  const pick = allowed.sort((a, b) => Number(b.local) - Number(a.local))[0];
  if (!pick) {
    if (!models.length) return { error: "No hay ningún modelo configurado. Revisa la sección Modelos de la documentación." } as const;
    if (opts.needsVision) return { error: "Ningún modelo disponible admite imágenes con estos ajustes." } as const;
    return { error: "No hay modelos locales. Desactiva el modo Privado para usar uno externo." } as const;
  }
  return { model: pick } as const;
}

import "server-only";
import { config } from "../config";
import type { ChatMessage, GenerateOptions, ModelInfo, Provider } from "./types";
import { ProviderError } from "./types";
import { fetchT, isPrivateHost, lines } from "./util";

/** Ollama (https://ollama.com) reached over its HTTP API. */

const base = () => config.ai.ollama.url;
const visionCache = new Map<string, boolean>();

async function hasVision(model: string) {
  if (visionCache.has(model)) return visionCache.get(model)!;
  let v = false;
  try {
    const r = await fetchT(`${base()}/api/show`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model }),
      timeoutMs: 2000,
    });
    if (r.ok) {
      const j = (await r.json()) as { capabilities?: string[] };
      v = Array.isArray(j.capabilities) && j.capabilities.includes("vision");
    }
  } catch {}
  visionCache.set(model, v);
  return v;
}

export const ollamaProvider: Provider = {
  id: "ollama",
  label: "Ollama",
  get local() {
    return isPrivateHost(base());
  },
  configured() {
    return config.ai.ollama.enabled && Boolean(base());
  },
  policy() {
    const local = isPrivateHost(base());
    return {
      processor: `Ollama en ${new URL(base()).host}`,
      location: local ? "Tu máquina o tu red privada" : "Un servidor Ollama remoto (fuera de tu red)",
      sent: "La conversación activa (y las imágenes adjuntas) en cada petición.",
      retention:
        "Ollama no guarda las conversaciones de /api/chat en disco; mantiene el modelo cargado en memoria. Sus propios logs pueden registrar metadatos de la petición.",
      policyUrl: "https://github.com/ollama/ollama/blob/main/docs/faq.md",
    };
  },
  async listModels(): Promise<ModelInfo[]> {
    if (!this.configured()) return [];
    try {
      const r = await fetchT(`${base()}/api/tags`, { timeoutMs: 1500 });
      if (!r.ok) return [];
      const j = (await r.json()) as { models?: { name: string }[] };
      const local = isPrivateHost(base());
      return Promise.all(
        (j.models || []).map(async (m) => ({
          id: `ollama:${m.name}`,
          provider: "ollama",
          model: m.name,
          label: m.name,
          local,
          vision: await hasVision(m.name),
        })),
      );
    } catch {
      return [];
    }
  },
  async *stream(model: string, messages: ChatMessage[], opts: GenerateOptions) {
    let r: Response;
    try {
      r = await fetchT(`${base()}/api/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: opts.signal,
        body: JSON.stringify({
          model,
          stream: true,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content,
            ...(m.images?.length ? { images: m.images.map((i) => i.data) } : {}),
          })),
          options: { temperature: opts.temperature, num_predict: opts.maxTokens },
        }),
      });
    } catch (e) {
      if (opts.signal.aborted) return;
      throw new ProviderError(`Ollama no responde en ${base()}`, 503);
    }
    if (!r.ok || !r.body) throw new ProviderError(`Ollama respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
    for await (const line of lines(r.body)) {
      if (!line.trim()) continue;
      const j = JSON.parse(line) as { message?: { content?: string }; error?: string; done?: boolean };
      if (j.error) throw new ProviderError(`Ollama: ${j.error}`);
      if (j.message?.content) yield j.message.content;
      if (j.done) return;
    }
  },
};

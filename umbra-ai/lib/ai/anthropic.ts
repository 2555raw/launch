import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config";
import type { ChatMessage, GenerateOptions, ModelInfo, Provider } from "./types";
import { ProviderError } from "./types";

/**
 * Claude through the Anthropic API (official SDK). The API key stays on the
 * server. The base URL is set explicitly so an unrelated ANTHROPIC_BASE_URL in
 * the environment can never redirect traffic.
 */

const c = () => config.ai.anthropic;
let client: Anthropic | null = null;
function getClient() {
  if (!client) client = new Anthropic({ apiKey: c().apiKey, baseURL: c().baseUrl, maxRetries: 2 });
  return client;
}

const LABELS: Record<string, string> = {
  "claude-opus-5-6": "Claude Opus 5.6",
  "claude-sonnet-5-6": "Claude Sonnet 5.6",
  "claude-haiku-5-5": "Claude Haiku 5.5",
  "claude-opus-5-5": "Claude Opus 5.5",
  "claude-fable-5-2": "Claude Fable 5.2",
};

export const anthropicProvider: Provider = {
  id: "anthropic",
  label: "Anthropic",
  local: false,
  configured() {
    return Boolean(c().apiKey);
  },
  policy() {
    return {
      processor: "Anthropic (API de Claude)",
      location: "Servidores de Anthropic",
      sent: "La conversación activa, el mensaje de sistema y las imágenes adjuntas, en cada mensaje.",
      retention:
        "Según los términos comerciales de Anthropic, los datos de la API no se usan para entrenar por defecto y se conservan un periodo limitado (30 días de forma estándar; más si se marcan por infringir la política de uso). Claude Opus 5.6 exige la retención de 30 días: no está disponible con retención cero (ZDR) sin autorización expresa.",
      policyUrl: "https://privacy.anthropic.com",
    };
  },
  async listModels(): Promise<ModelInfo[]> {
    if (!this.configured()) return [];
    return c().models.map((m) => ({
      id: `anthropic:${m}`,
      provider: "anthropic",
      model: m,
      label: LABELS[m] || m,
      local: false,
      vision: true,
    }));
  },
  async *stream(model: string, messages: ChatMessage[], opts: GenerateOptions) {
    const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
    const turns: Anthropic.MessageParam[] = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.images?.length
          ? [
              ...m.images.map((i) => ({
                type: "image" as const,
                source: {
                  type: "base64" as const,
                  media_type: i.mime as "image/png" | "image/jpeg" | "image/gif" | "image/webp",
                  data: i.data,
                },
              })),
              { type: "text" as const, text: m.content || "(imagen)" },
            ]
          : m.content,
      }));
    // Current Claude models reject temperature, so it is not sent; thinking
    // runs adaptively and only the visible text is streamed back.
    // Server-side fallback (beta) re-runs a declined request on a fallback model.
    const params = {
      model,
      max_tokens: opts.maxTokens,
      system: system || undefined,
      messages: turns,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    } as unknown as Anthropic.Beta.Messages.MessageCreateParamsStreaming;
    try {
      const stream = getClient().beta.messages.stream(params, { signal: opts.signal });
      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
        if (event.type === "message_delta" && (event.delta as { stop_reason?: string }).stop_reason === "refusal")
          yield "\n\n_El modelo ha declinado responder a esta petición._";
      }
    } catch (e) {
      if (opts.signal.aborted) return;
      if (e instanceof Anthropic.AuthenticationError) throw new ProviderError("La clave de Anthropic no es válida", 502);
      if (e instanceof Anthropic.RateLimitError) throw new ProviderError("Anthropic: límite de peticiones alcanzado", 429);
      if (e instanceof Anthropic.APIError) throw new ProviderError(`Anthropic ${e.status ?? ""}: ${e.message}`.trim());
      throw new ProviderError("No se pudo conectar con Anthropic", 503);
    }
  },
};

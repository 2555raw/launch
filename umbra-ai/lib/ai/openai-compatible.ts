import "server-only";
import { config } from "../config";
import type { ChatMessage, GenerateOptions, ModelInfo, Provider, ProviderPolicy } from "./types";
import { ProviderError } from "./types";
import { fetchT, isPrivateHost, lines } from "./util";

/**
 * Any server that speaks the OpenAI-style /chat/completions API: llama.cpp
 * server, LM Studio, vLLM, LocalAI, OpenRouter, OpenAI, Groq, Together...
 * The key stays on the server and is sent only to that base URL.
 */

const c = () => config.ai.openaiCompat;

function knownPolicy(host: string): Pick<ProviderPolicy, "retention" | "policyUrl"> {
  if (host.endsWith("openai.com"))
    return {
      retention:
        "OpenAI no usa los datos de la API para entrenar por defecto y conserva entradas y salidas hasta 30 días para detectar abusos, salvo acuerdo de retención cero (ZDR).",
      policyUrl: "https://platform.openai.com/docs/guides/your-data",
    };
  if (host.endsWith("openrouter.ai"))
    return {
      retention:
        "OpenRouter no guarda el texto de los prompts salvo que actives el registro en tu cuenta, pero reenvía la petición a un proveedor final con su propia política de retención.",
      policyUrl: "https://openrouter.ai/privacy",
    };
  if (host.endsWith("groq.com"))
    return { retention: "Consulta la política de datos de Groq.", policyUrl: "https://groq.com/privacy-policy/" };
  return { retention: "Depende de quién opere ese servidor: revisa su política antes de activarlo." };
}

export const openaiCompatProvider: Provider = {
  id: "openai",
  get label() {
    return c().label || (c().baseUrl ? new URL(c().baseUrl).host : "API compatible");
  },
  get local() {
    return isPrivateHost(c().baseUrl);
  },
  configured() {
    return Boolean(c().baseUrl);
  },
  policy() {
    const host = new URL(c().baseUrl).host;
    const local = isPrivateHost(c().baseUrl);
    return {
      processor: `${c().label || host} (${host})`,
      location: local ? "Tu red privada" : "Servidores de un tercero",
      sent: "La conversación activa, los ajustes del modelo y las imágenes adjuntas, en cada mensaje.",
      ...(local ? { retention: "Lo decide el servidor que tú ejecutas." } : knownPolicy(host)),
    };
  },
  async listModels(): Promise<ModelInfo[]> {
    if (!this.configured()) return [];
    const local = isPrivateHost(c().baseUrl);
    let names = c().models;
    if (!names.length) {
      try {
        const r = await fetchT(`${c().baseUrl}/models`, {
          headers: c().apiKey ? { authorization: `Bearer ${c().apiKey}` } : {},
          timeoutMs: 3000,
        });
        if (r.ok) names = ((await r.json()) as { data?: { id: string }[] }).data?.map((m) => m.id).slice(0, 50) || [];
      } catch {}
    }
    return names.map((n) => ({
      id: `openai:${n}`,
      provider: "openai",
      model: n,
      label: n,
      local,
      vision: c().visionModels.includes(n),
    }));
  },
  async *stream(model: string, messages: ChatMessage[], opts: GenerateOptions) {
    let r: Response;
    try {
      r = await fetchT(`${c().baseUrl}/chat/completions`, {
        method: "POST",
        signal: opts.signal,
        headers: {
          "content-type": "application/json",
          ...(c().apiKey ? { authorization: `Bearer ${c().apiKey}` } : {}),
        },
        body: JSON.stringify({
          model,
          stream: true,
          temperature: opts.temperature,
          max_tokens: opts.maxTokens,
          messages: messages.map((m) =>
            m.images?.length
              ? {
                  role: m.role,
                  content: [
                    { type: "text", text: m.content },
                    ...m.images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.mime};base64,${i.data}` } })),
                  ],
                }
              : { role: m.role, content: m.content },
          ),
        }),
      });
    } catch {
      if (opts.signal.aborted) return;
      throw new ProviderError(`No se pudo conectar con ${new URL(c().baseUrl).host}`, 503);
    }
    if (!r.ok || !r.body) {
      const detail = (await r.text()).slice(0, 200);
      throw new ProviderError(`El proveedor respondió ${r.status}${detail ? `: ${detail}` : ""}`, r.status === 429 ? 429 : 502);
    }
    for await (const line of lines(r.body)) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const j = JSON.parse(data) as { choices?: { delta?: { content?: string } }[]; error?: { message?: string } };
        if (j.error) throw new ProviderError(j.error.message || "Error del proveedor");
        const t = j.choices?.[0]?.delta?.content;
        if (t) yield t;
      } catch (e) {
        if (e instanceof ProviderError) throw e;
      }
    }
  },
};

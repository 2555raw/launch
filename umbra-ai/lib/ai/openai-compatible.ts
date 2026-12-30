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
        "OpenAI does not train on API data by default and keeps inputs and outputs for up to 30 days for abuse monitoring, unless you have a zero data retention (ZDR) agreement.",
      policyUrl: "https://platform.openai.com/docs/guides/your-data",
    };
  if (host.endsWith("openrouter.ai"))
    return {
      retention:
        "OpenRouter does not store prompt text unless you turn on logging in your account, but it forwards the request to an upstream provider with its own retention policy.",
      policyUrl: "https://openrouter.ai/privacy",
    };
  if (host.endsWith("groq.com"))
    return { retention: "See Groq's data policy.", policyUrl: "https://groq.com/privacy-policy/" };
  return { retention: "It depends on who runs that server: check its policy before turning it on." };
}

type RemoteModel = {
  id: string;
  name?: string;
  context_length?: number;
  pricing?: { prompt?: string; completion?: string };
  architecture?: { input_modalities?: string[]; output_modalities?: string[] };
};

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
      location: local ? "Your private network" : "Third-party servers",
      sent: "The active conversation, model settings and attached images, on every message.",
      ...(local ? { retention: "Decided by the server you run." } : knownPolicy(host)),
    };
  },
  async listModels(): Promise<ModelInfo[]> {
    if (!this.configured()) return [];
    const local = isPrivateHost(c().baseUrl);
    // What the provider says about each model (OpenRouter gives names, context and prices).
    const info = new Map<string, RemoteModel>();
    try {
      const r = await fetchT(`${c().baseUrl}/models`, {
        headers: c().apiKey ? { authorization: `Bearer ${c().apiKey}` } : {},
        timeoutMs: 8000,
      });
      if (r.ok) for (const m of ((await r.json()) as { data?: RemoteModel[] }).data || []) if (m?.id) info.set(m.id, m);
    } catch {}
    // Batch variants only work with the batch endpoint, and some models answer with
    // images or audio only. Neither can reply in a chat, so they are left out.
    const chatable = (m: RemoteModel) =>
      !m.id.endsWith(":batch") && (m.architecture?.output_modalities?.includes("text") ?? true);
    const names = c().models.length ? c().models : [...info.values()].filter(chatable).map((m) => m.id).sort().slice(0, 1000);
    return names.map((n) => {
      const m = info.get(n);
      const [maker, title] = m?.name?.includes(": ") ? m.name.split(/: (.*)/s) : [undefined, m?.name];
      const per1M = (v?: string) => (v != null && v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v) * 1e6 * 10000) / 10000 : undefined);
      return {
        id: `openai:${n}`,
        provider: "openai",
        model: n,
        label: title || n,
        local,
        vision: c().visionModels.includes(n) || Boolean(m?.architecture?.input_modalities?.includes("image")),
        imageOut: Boolean(m?.architecture?.output_modalities?.includes("image")) || undefined,
        maker,
        context: m?.context_length || undefined,
        priceIn: per1M(m?.pricing?.prompt),
        priceOut: per1M(m?.pricing?.completion),
      };
    });
  },
  async *stream(model: string, messages: ChatMessage[], opts: GenerateOptions) {
    let r: Response;
    try {
      r = await fetchT(`${c().baseUrl}/chat/completions`, {
        method: "POST",
        signal: opts.signal,
        headers: {
          "content-type": "application/json",
          ...((opts.apiKey || c().apiKey) ? { authorization: `Bearer ${opts.apiKey || c().apiKey}` } : {}),
        },
        body: JSON.stringify({
          model,
          stream: true,
          temperature: opts.temperature,
          max_tokens: opts.maxTokens,
          ...(opts.imageOut ? { modalities: ["image", "text"] } : {}),
          // OpenRouter adds the real cost of the request to the last chunk.
          ...(/(^|\.)openrouter\.ai$/.test(new URL(c().baseUrl).hostname) ? { usage: { include: true } } : {}),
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
      throw new ProviderError(`Could not connect to ${new URL(c().baseUrl).host}`, 503);
    }
    if (!r.ok || !r.body) {
      // Show only the provider's own error message, never the rest of its body (it can carry account ids).
      const raw = await r.text();
      let detail = "";
      try {
        const e = (JSON.parse(raw) as { error?: { message?: unknown } }).error?.message;
        if (typeof e === "string") detail = e.slice(0, 200);
      } catch {}
      throw new ProviderError(`The provider answered ${r.status}${detail ? `: ${detail}` : ""}`, r.status === 429 ? 429 : 502);
    }
    for await (const line of lines(r.body)) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        type Img = { image_url?: { url?: string } };
        const j = JSON.parse(data) as {
          choices?: { delta?: { content?: string; images?: Img[] }; message?: { images?: Img[] } }[];
          error?: { message?: string };
          usage?: { cost?: number; prompt_tokens?: number; completion_tokens?: number };
        };
        if (j.usage) opts.onUsage?.({ costUsd: typeof j.usage.cost === "number" ? j.usage.cost : undefined, inTokens: j.usage.prompt_tokens, outTokens: j.usage.completion_tokens });
        if (j.error) throw new ProviderError(j.error.message || "Provider error");
        const ch = j.choices?.[0];
        const t = ch?.delta?.content;
        if (t) yield t;
        // Generated images arrive as data: URLs. Only plain raster images are passed on.
        for (const im of [...(ch?.delta?.images || []), ...(ch?.message?.images || [])]) {
          const url = im?.image_url?.url;
          if (typeof url === "string" && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(url)) yield { image: url };
        }
      } catch (e) {
        if (e instanceof ProviderError) throw e;
      }
    }
  },
};

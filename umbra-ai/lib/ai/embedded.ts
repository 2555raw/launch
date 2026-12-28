import "server-only";
import path from "node:path";
import fs from "node:fs";
import { config } from "../config";
import type { ChatMessage, GenerateOptions, ModelInfo, Provider } from "./types";
import { ProviderError } from "./types";
import { pushQueue } from "./util";

/**
 * Built-in engine: runs a GGUF model inside this Node process with
 * llama.cpp (node-llama-cpp). Nothing leaves the server. Each request gets a
 * fresh context (KV cache) that is disposed as soon as the answer ends, so no
 * conversation state survives a request.
 */

type Loaded = {
  model: import("node-llama-cpp").LlamaModel;
  mod: typeof import("node-llama-cpp");
};

let loading: Promise<Loaded> | null = null;
let queue: Promise<unknown> = Promise.resolve();

function cfg() {
  return config.ai.embedded;
}

function modelName() {
  return cfg().modelName || path.basename(cfg().modelPath).replace(/\.gguf$/i, "");
}

async function load(): Promise<Loaded> {
  if (!loading) {
    loading = (async () => {
      const mod = await import("node-llama-cpp");
      const llama = await mod.getLlama({ gpu: "auto" });
      const model = await llama.loadModel({ modelPath: path.resolve(cfg().modelPath) });
      return { model, mod };
    })().catch((e) => {
      loading = null;
      throw e;
    });
  }
  return loading;
}

export const embeddedProvider: Provider = {
  id: "local",
  label: "Motor integrado",
  local: true,
  configured() {
    return Boolean(cfg().modelPath) && fs.existsSync(path.resolve(cfg().modelPath));
  },
  policy() {
    return {
      processor: "Este servidor (llama.cpp dentro del proceso de la app)",
      location: "La misma máquina que sirve la web",
      sent: "Nada sale del servidor.",
      retention:
        "El texto vive en la RAM mientras se genera la respuesta; el contexto del modelo se destruye al terminar cada respuesta.",
    };
  },
  async listModels(): Promise<ModelInfo[]> {
    if (!this.configured()) return [];
    const name = modelName();
    return [{ id: `local:${name}`, provider: "local", model: name, label: name, local: true, vision: false }];
  },
  async *stream(_model: string, messages: ChatMessage[], opts: GenerateOptions) {
    const { model, mod } = await load().catch((e) => {
      throw new ProviderError(`No se pudo cargar el modelo local: ${e instanceof Error ? e.message : e}`, 503);
    });
    const q = pushQueue<string>();

    // One generation at a time on CPU; later requests wait their turn.
    const job = queue.then(async () => {
      if (opts.signal.aborted) return q.end();
      const context = await model.createContext({
        contextSize: { max: cfg().contextSize },
        threads: cfg().threads || undefined,
      });
      try {
        const chat = new mod.LlamaChat({ contextSequence: context.getSequence() });
        const history: import("node-llama-cpp").ChatHistoryItem[] = [];
        for (const m of messages) {
          if (m.role === "system") history.push({ type: "system", text: m.content });
          else if (m.role === "user") history.push({ type: "user", text: m.content });
          else history.push({ type: "model", response: [m.content] });
        }
        history.push({ type: "model", response: [] });
        await chat.generateResponse(history, {
          maxTokens: opts.maxTokens,
          temperature: opts.temperature,
          signal: opts.signal,
          stopOnAbortSignal: true,
          onTextChunk: (t) => q.push(t),
        });
        chat.dispose();
        q.end();
      } catch (e) {
        if (opts.signal.aborted) q.end();
        else q.end(new ProviderError(e instanceof Error ? e.message : String(e)));
      } finally {
        await context.dispose();
      }
    });
    queue = job.catch(() => {});
    yield* q.iterate();
  },
};

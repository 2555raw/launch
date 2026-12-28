import "server-only";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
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

/**
 * Threads for llama.cpp. Containers often report the host's core count while
 * the CPU quota (cgroup) is much smaller; using every reported core makes
 * the threads fight for a few real ones and generation crawls. Use the quota,
 * leave one core for the web server, and cap it: a small model gains nothing
 * past ~8 threads.
 */
export function pickThreads() {
  if (cfg().threads) return cfg().threads;
  let cores = os.availableParallelism?.() ?? os.cpus().length;
  try {
    const [quota, period] = fs.readFileSync("/sys/fs/cgroup/cpu.max", "utf8").trim().split(/\s+/);
    if (quota !== "max") cores = Math.min(cores, Math.max(1, Math.floor(Number(quota) / Number(period))));
  } catch {}
  return Math.max(1, Math.min(8, cores > 2 ? cores - 1 : cores));
}

function modelName() {
  return cfg().modelName || path.basename(cfg().modelPath).replace(/\.gguf$/i, "");
}

async function load(): Promise<Loaded> {
  if (!loading) {
    loading = (async () => {
      const mod = await import("node-llama-cpp");
      const llama = await mod.getLlama({ gpu: process.env.EMBEDDED_GPU === "auto" ? "auto" : false });
      const model = await llama.loadModel({ modelPath: path.resolve(cfg().modelPath) });
      return { model, mod };
    })().catch((e) => {
      loading = null;
      throw e;
    });
  }
  return loading;
}

/** Loads the model in the background so the first question does not wait for it. */
export function warmUp() {
  if (!embeddedProvider.configured()) return;
  load().then(
    () => console.log(JSON.stringify({ msg: "local model ready", threads: pickThreads() })),
    (e) => console.error(JSON.stringify({ msg: "local model failed to load", error: e instanceof Error ? e.message : String(e) })),
  );
}

export const embeddedProvider: Provider = {
  id: "local",
  label: "Built-in engine",
  local: true,
  configured() {
    return Boolean(cfg().modelPath) && fs.existsSync(path.resolve(cfg().modelPath));
  },
  policy() {
    return {
      processor: "This server (llama.cpp inside the app process)",
      location: "The same machine that serves the website",
      sent: "Nothing leaves the server.",
      retention:
        "The text lives in RAM while the answer is generated; the model context is destroyed after every answer.",
    };
  },
  async listModels(): Promise<ModelInfo[]> {
    if (!this.configured()) return [];
    const name = modelName();
    return [{ id: `local:${name}`, provider: "local", model: name, label: name, local: true, vision: false }];
  },
  async *stream(_model: string, messages: ChatMessage[], opts: GenerateOptions) {
    const { model, mod } = await load().catch((e) => {
      throw new ProviderError(`Could not load the local model: ${e instanceof Error ? e.message : e}`, 503);
    });
    const q = pushQueue<string>();

    // One generation at a time on CPU; later requests wait their turn.
    const job = queue.then(async () => {
      if (opts.signal.aborted) return q.end();
      const context = await model.createContext({
        contextSize: { max: cfg().contextSize },
        threads: pickThreads(),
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

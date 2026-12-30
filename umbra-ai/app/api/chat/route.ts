import { z } from "zod";
import { config } from "@/lib/config";
import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { getSessionUser } from "@/lib/session";
import { rateLimit } from "@/lib/ratelimit";
import { refundMessage, takeMessage } from "@/lib/db";
import { entitlement, spendCredit } from "@/lib/billing";
import { track } from "@/lib/generations";
import { techLog } from "@/lib/log";
import { providerById, resolveModel } from "@/lib/ai/registry";
import { ProviderError, type ChatMessage } from "@/lib/ai/types";
import { buildSystemPrompt } from "@/lib/ai/prompt";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const Image = z.object({
  mime: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]),
  data: z.string().max(7_000_000).regex(/^[A-Za-z0-9+/=]+$/),
});
const Body = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(config.maxInputChars),
        images: z.array(Image).max(4).optional(),
      }),
    )
    .min(1)
    .max(200),
  model: z.string().max(200).default("auto"),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(16).max(config.ai.maxMaxTokens).optional(),
  privateOnly: z.boolean().default(true),
  direct: z.boolean().default(false),
  /** The user's own key for the OpenAI-compatible provider. Used for this request only; never stored or logged. */
  apiKey: z.string().trim().min(10).max(300).regex(/^[\x21-\x7e]+$/).optional(),
});

/**
 * Streams an answer as NDJSON lines:
 *   {"t":"meta","model":{...},"remaining":n}
 *   {"t":"d","v":"text"}  (repeated)
 *   {"t":"done"} | {"t":"error","message":"..."}
 * The request body lives only in this function's memory. Nothing is written
 * anywhere; the log line records sizes and timing, never text.
 */
export const POST = route("/api/chat", async (req, { rid }) => {
  const t0 = Date.now();
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in to chat." }, 401);

  const raw = await req.text();
  if (raw.length > config.maxInputChars * 2 + 30_000_000) return json({ error: "Message too large" }, 413);
  let data: unknown = null;
  try {
    data = JSON.parse(raw);
  } catch {}
  const parsed = Body.safeParse(data);
  if (!parsed.success) return json({ error: "Invalid request" }, 400);
  const body = parsed.data;
  const total = body.messages.reduce((n, m) => n + m.content.length, 0);
  if (total > config.maxInputChars) return json({ error: "The conversation is too long. Start a new chat." }, 413);
  if (body.messages[body.messages.length - 1].role !== "user") return json({ error: "The last message must be yours." }, 400);

  const needsVision = body.messages.some((m) => m.images?.length);
  const resolved = await resolveModel(body.model, { privateOnly: body.privateOnly, needsVision });
  if ("error" in resolved) return json({ error: resolved.error }, 400);
  const model = resolved.model;
  const provider = providerById(model.provider)!;

  const burst = rateLimit(`msg:${user.id}`, config.messagesPerMinute, 60_000);
  if (!burst.ok) return json({ error: `Too many messages at once. Wait ${Math.ceil(burst.resetMs / 1000)} s.` }, 429);
  // Who pays for this answer:
  // - "own": the user's own API key, so the provider bills them;
  // - "plan": a paid plan (private model unlimited, external models from credit);
  // - "free": one of the account's free messages.
  const ownKey = body.apiKey && model.provider === "openai" ? body.apiKey : undefined;
  const ent = entitlement(user.id);
  const mode: "own" | "plan" | "free" = ownKey ? "own" : ent.active ? "plan" : "free";
  // What an external answer may cost, from the model's listed prices.
  const priceIn = model.priceIn ?? 3;
  const priceOut = model.priceOut ?? 15;
  const inCostUsd = (Math.ceil(total / 4) * priceIn) / 1e6;
  let maxTokens = body.maxTokens ?? config.ai.defaultMaxTokens;
  if (mode === "free" && !model.local) {
    // Free messages: cheap external models only, with shorter answers.
    const cheap = model.priceIn != null && model.priceOut != null && model.priceIn <= config.freeModelMaxPriceIn && model.priceOut <= config.freeModelMaxPriceOut;
    if (!cheap) return json({ error: "This model needs a plan. Free messages work with Private mode and the cheaper models.", needsPlan: true }, 402);
    maxTokens = Math.min(maxTokens, config.freeMaxTokens);
  }
  if (mode === "plan" && !model.local) {
    // Never let one answer cost much more than the credit left.
    const left = ent.creditUsd - inCostUsd;
    if (left <= 0) {
      return json({ error: "Your plan's credit for external models is used up. Private mode is still unlimited until your plan ends.", plan: true }, 402);
    }
    maxTokens = Math.max(16, Math.min(maxTokens, Math.floor((left * 1e6) / priceOut)));
  }
  const quota = mode === "free" ? takeMessage(user.id, config.freeMessages) : { ok: true as const, remaining: undefined };
  if (!quota.ok) return json({ error: `You have used your ${config.freeMessages} free messages.`, remaining: 0, limit: config.freeMessages }, 402);
  let usage: { costUsd?: number; inTokens?: number; outTokens?: number } = {};
  let outChars = 0;

  const messages: ChatMessage[] = [{ role: "system", content: buildSystemPrompt({ direct: body.direct }) }, ...body.messages];
  const ctrl = new AbortController();
  req.signal.addEventListener("abort", () => ctrl.abort());
  const untrack = track(user.id, ctrl);
  const enc = new TextEncoder();
  let outBytes = 0;
  let status = 200;
  let note: string | undefined;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: unknown) => {
        const b = enc.encode(JSON.stringify(o) + "\n");
        outBytes += b.length;
        try {
          controller.enqueue(b);
        } catch {}
      };
      send({ t: "meta", model, remaining: quota.remaining, limit: config.freeMessages, ownKey: !!ownKey, plan: ent.active ? { id: ent.plan, creditUsd: ent.creditUsd, until: ent.until } : null });
      let produced = false;
      try {
        for await (const chunk of provider.stream(model.model, messages, {
          temperature: body.temperature ?? config.ai.defaultTemperature,
          maxTokens,
          signal: ctrl.signal,
          apiKey: ownKey,
          imageOut: model.imageOut,
          onUsage: (u) => (usage = u),
        })) {
          if (ctrl.signal.aborted) break;
          if (chunk) produced = true;
          if (typeof chunk === "string") {
            outChars += chunk.length;
            send({ t: "d", v: chunk });
          }
          else send({ t: "img", v: chunk.image });
        }
        if (ctrl.signal.aborted) note = "aborted";
        send({ t: "done" });
      } catch (e) {
        status = e instanceof ProviderError ? e.status : 500;
        note = "provider_error";
        if (!produced && mode === "free") refundMessage(user.id);
        send({ t: "error", message: e instanceof ProviderError ? e.message : "Error while generating the answer" });
      } finally {
        // Plan credit pays for external answers at the provider's reported cost,
        // or an estimate from the model's prices when it reports none.
        if (mode === "plan" && !model.local && (produced || usage.costUsd)) {
          const inTok = usage.inTokens ?? Math.ceil(total / 4);
          const outTok = usage.outTokens ?? Math.ceil(outChars / 4);
          const est = (priceIn * inTok + priceOut * outTok) / 1e6;
          spendCredit(user.id, usage.costUsd ?? est);
        }
        untrack();
        try {
          controller.close();
        } catch {}
        techLog({ rid, method: "POST", route: "/api/chat", status, ms: Date.now() - t0, inBytes: raw.length, outBytes, provider: model.provider, note });
      }
    },
    cancel() {
      ctrl.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
      "x-umbra-stream": "1",
    },
  });
});

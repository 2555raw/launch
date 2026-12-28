import { z } from "zod";
import { config } from "@/lib/config";
import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { getSessionUser } from "@/lib/session";
import { rateLimit } from "@/lib/ratelimit";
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
  if (!user) return json({ error: "Inicia sesión para chatear." }, 401);

  const raw = await req.text();
  if (raw.length > config.maxInputChars * 2 + 30_000_000) return json({ error: "Mensaje demasiado grande" }, 413);
  let data: unknown = null;
  try {
    data = JSON.parse(raw);
  } catch {}
  const parsed = Body.safeParse(data);
  if (!parsed.success) return json({ error: "Petición no válida" }, 400);
  const body = parsed.data;
  const total = body.messages.reduce((n, m) => n + m.content.length, 0);
  if (total > config.maxInputChars) return json({ error: "La conversación es demasiado larga. Empieza un chat nuevo." }, 413);
  if (body.messages[body.messages.length - 1].role !== "user") return json({ error: "El último mensaje debe ser tuyo." }, 400);

  const needsVision = body.messages.some((m) => m.images?.length);
  const resolved = await resolveModel(body.model, { privateOnly: body.privateOnly, needsVision });
  if ("error" in resolved) return json({ error: resolved.error }, 400);
  const model = resolved.model;
  const provider = providerById(model.provider)!;

  const rl = rateLimit(`msg:${user.id}`, config.messagesPerHour, 3600_000);
  if (!rl.ok)
    return json({ error: `Has llegado al límite de ${config.messagesPerHour} mensajes por hora. Vuelve en ${Math.ceil(rl.resetMs / 60000)} min.` }, 429);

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
      send({ t: "meta", model, remaining: rl.remaining, limit: config.messagesPerHour });
      try {
        for await (const chunk of provider.stream(model.model, messages, {
          temperature: body.temperature ?? config.ai.defaultTemperature,
          maxTokens: body.maxTokens ?? config.ai.defaultMaxTokens,
          signal: ctrl.signal,
        })) {
          if (ctrl.signal.aborted) break;
          send({ t: "d", v: chunk });
        }
        if (ctrl.signal.aborted) note = "aborted";
        send({ t: "done" });
      } catch (e) {
        status = e instanceof ProviderError ? e.status : 500;
        note = "provider_error";
        send({ t: "error", message: e instanceof ProviderError ? e.message : "Error al generar la respuesta" });
      } finally {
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

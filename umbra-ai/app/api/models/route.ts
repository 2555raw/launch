import { config } from "@/lib/config";
import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { listModels } from "@/lib/ai/registry";
import { openaiCompatProvider } from "@/lib/ai/openai-compatible";

export const dynamic = "force-dynamic";

export const GET = route("/api/models", async (req) => {
  const force = new URL(req.url).searchParams.has("refresh");
  const models = await listModels(force);
  // Which models free messages can use (see the chat route).
  const freeOk = (m: (typeof models)[number]) =>
    m.local || (m.priceIn != null && m.priceOut != null && m.priceIn <= config.freeModelMaxPriceIn && m.priceOut <= config.freeModelMaxPriceOut);
  return json({
    models: models.map((m) => ({ ...m, freeOk: freeOk(m) })),
    /** Whether users can paste their own key for the OpenAI-compatible provider. */
    ownKey: openaiCompatProvider.configured() ? new URL(config.ai.openaiCompat.baseUrl).host : null,
    defaults: {
      temperature: config.ai.defaultTemperature,
      maxTokens: config.ai.defaultMaxTokens,
      maxMaxTokens: config.ai.maxMaxTokens,
    },
  });
});

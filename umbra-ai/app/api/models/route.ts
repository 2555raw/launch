import { config } from "@/lib/config";
import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { listModels } from "@/lib/ai/registry";

export const dynamic = "force-dynamic";

export const GET = route("/api/models", async (req) => {
  const force = new URL(req.url).searchParams.has("refresh");
  const models = await listModels(force);
  return json({
    models,
    defaults: {
      temperature: config.ai.defaultTemperature,
      maxTokens: config.ai.defaultMaxTokens,
      maxMaxTokens: config.ai.maxMaxTokens,
    },
  });
});

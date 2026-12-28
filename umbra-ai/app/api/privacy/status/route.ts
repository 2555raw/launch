import { config } from "@/lib/config";
import { describeSchema } from "@/lib/db";
import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { providers } from "@/lib/ai/registry";
import { getSessionUser } from "@/lib/session";
import { runningCount } from "@/lib/generations";

export const dynamic = "force-dynamic";

/**
 * Live privacy facts, computed from this running server: the actual database
 * schema, the configured providers and what each receives.
 */
export const GET = route("/api/privacy/status", async () => {
  const user = await getSessionUser();
  const schema = describeSchema();
  const chatTables = schema.filter((t) => /chat|message|prompt|conversation|file|memory/i.test(t.table + t.columns.join(" ")));
  return json({
    memory: false,
    persistentHistory: false,
    autosave: false,
    analytics: false,
    browserStorage: false,
    tempFiles: "in-memory-only",
    database: { tables: schema, conversationTables: chatTables.length },
    logs: {
      fields: ["ts", "rid", "method", "route", "status", "ms", "inBytes", "outBytes", "provider", "note"],
      content: false,
      ip: false,
    },
    session: user
      ? { method: user.method, expiresAt: user.sessionExpiresAt, ttlHours: config.sessionTtlHours, runningGenerations: runningCount(user.id) }
      : null,
    providers: providers.map((p) => ({
      id: p.id,
      label: p.label,
      configured: p.configured(),
      local: p.configured() ? p.local : null,
      policy: p.configured() ? p.policy() : null,
    })),
  });
});

import { json } from "@/lib/http";
import { formatLogLine, recentLogs } from "@/lib/log";
import { route } from "@/lib/route";

export const dynamic = "force-dynamic";

/** The last technical log lines, exactly as the server keeps them. They never contain message text. */
export const GET = route("/api/privacy/logs", async () => {
  const entries = recentLogs().filter((e) => e.route !== "/api/privacy/logs").slice(0, 12);
  return json({ entries, lines: entries.map(formatLogLine) });
});

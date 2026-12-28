import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { destroyCurrentSession, getSessionUser } from "@/lib/session";
import { runningCount } from "@/lib/generations";
import { peekRate } from "@/lib/ratelimit";
import { config } from "@/lib/config";

export const dynamic = "force-dynamic";

export const GET = route("/api/session", async () => {
  const user = await getSessionUser();
  if (!user) return json({ user: null, limit: config.messagesPerHour });
  return json({
    user,
    remaining: peekRate(`msg:${user.id}`, config.messagesPerHour, 3600_000).remaining,
    limit: config.messagesPerHour,
  });
});

/**
 * Ends the session: stops running generations, deletes the session row,
 * removes the cookie and asks the browser to clear any cache/storage for
 * this site (Clear-Site-Data).
 */
export const DELETE = route("/api/session", async () => {
  const user = await getSessionUser();
  const stopped = user ? runningCount(user.id) : 0;
  await destroyCurrentSession();
  const res = json({ ok: true, stoppedGenerations: stopped, sessionDeleted: Boolean(user) });
  res.headers.set("Clear-Site-Data", '"cache", "cookies", "storage"');
  return res;
});

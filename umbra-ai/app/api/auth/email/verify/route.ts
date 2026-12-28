import { z } from "zod";
import { config } from "@/lib/config";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { createSession, findOrCreateUser } from "@/lib/session";
import { consumeLoginToken } from "@/lib/auth/email";

export const dynamic = "force-dynamic";
const Body = z.object({ token: z.string().min(20).max(100) });

export const POST = route("/api/auth/email/verify", async (req) => {
  if (!config.email.enabled) return json({ error: "Sign-in method disabled" }, 403);
  if (!rateLimit(`emv:${clientKey(req)}`, 10, 15 * 60 * 1000).ok) return json({ error: "Too many attempts" }, 429);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Invalid link" }, 400);
  const subject = consumeLoginToken(p.data.token);
  if (!subject) return json({ error: "The link has expired or was already used." }, 401);
  const user = findOrCreateUser("email", subject);
  if (!user) return json({ error: "Registration is disabled" }, 403);
  await createSession(user.id);
  return json({ ok: true });
});

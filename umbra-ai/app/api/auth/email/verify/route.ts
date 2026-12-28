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
  if (!config.email.enabled) return json({ error: "Método desactivado" }, 403);
  if (!rateLimit(`emv:${clientKey(req)}`, 10, 15 * 60 * 1000).ok) return json({ error: "Demasiados intentos" }, 429);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Enlace no válido" }, 400);
  const subject = consumeLoginToken(p.data.token);
  if (!subject) return json({ error: "El enlace ha caducado o ya se usó." }, 401);
  const user = findOrCreateUser("email", subject);
  if (!user) return json({ error: "Registro desactivado" }, 403);
  await createSession(user.id);
  return json({ ok: true });
});

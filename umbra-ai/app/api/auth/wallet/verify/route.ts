import { z } from "zod";
import { config } from "@/lib/config";
import { subjectHash } from "@/lib/crypto";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { createSession, findOrCreateUser } from "@/lib/session";
import { verifyChallenge } from "@/lib/auth/wallet";

export const dynamic = "force-dynamic";
const Body = z.object({ nonce: z.string().min(8).max(32), signature: z.string().min(40).max(2000) });

export const POST = route("/api/auth/wallet/verify", async (req) => {
  if (!config.wallet.enabled) return json({ error: "Método desactivado" }, 403);
  if (!rateLimit(`wvf:${clientKey(req)}`, 20, 15 * 60 * 1000).ok) return json({ error: "Demasiados intentos" }, 429);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Petición no válida" }, 400);
  const ch = await verifyChallenge(p.data.nonce, p.data.signature);
  if (!ch) return json({ error: "La firma no es válida o ha caducado. Vuelve a intentarlo." }, 401);
  const subject = ch.chain === "evm" ? ch.address.toLowerCase() : ch.address;
  const user = findOrCreateUser(ch.chain, subjectHash(ch.chain, subject));
  if (!user) return json({ error: "Registro desactivado" }, 403);
  await createSession(user.id);
  return json({ ok: true });
});

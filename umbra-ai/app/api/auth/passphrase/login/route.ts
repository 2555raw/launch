import { z } from "zod";
import { config } from "@/lib/config";
import { scryptVerify, subjectHash } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { createSession } from "@/lib/session";
import { isValidPassphrase, normalizePassphrase } from "@/lib/auth/passphrase";

export const dynamic = "force-dynamic";
const Body = z.object({ phrase: z.string().min(10).max(400) });

export const POST = route("/api/auth/passphrase/login", async (req) => {
  if (!config.passphrase.enabled) return json({ error: "Método desactivado" }, 403);
  if (!rateLimit(`login:${clientKey(req)}`, 10, 15 * 60 * 1000).ok)
    return json({ error: "Demasiados intentos. Espera 15 minutos." }, 429);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Frase no válida" }, 400);
  const phrase = normalizePassphrase(parsed.data.phrase);
  if (!isValidPassphrase(phrase)) return json({ error: "La frase no es válida: revisa las 12 palabras." }, 400);
  const row = getDb()
    .prepare("SELECT id, verifier FROM users WHERE subject_hash = ? AND method = 'passphrase'")
    .get(subjectHash("passphrase", phrase)) as { id: string; verifier: string | null } | undefined;
  if (!row || !row.verifier || !(await scryptVerify(phrase, row.verifier)))
    return json({ error: "No existe ninguna cuenta con esa frase." }, 401);
  getDb().prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(Date.now(), row.id);
  await createSession(row.id);
  return json({ ok: true });
});

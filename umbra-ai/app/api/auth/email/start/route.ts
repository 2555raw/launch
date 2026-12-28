import { z } from "zod";
import { config } from "@/lib/config";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { normalizeEmail, sendLoginLink } from "@/lib/auth/email";
import { sha256 } from "@/lib/crypto";

export const dynamic = "force-dynamic";
const Body = z.object({ email: z.email().max(254) });

export const POST = route("/api/auth/email/start", async (req) => {
  if (!config.email.enabled) return json({ error: "El acceso por email no está configurado en este servidor." }, 503);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Escribe un email válido." }, 400);
  const email = normalizeEmail(p.data.email);
  if (!rateLimit(`em:${clientKey(req)}`, 5, 15 * 60 * 1000).ok || !rateLimit(`em:${sha256(email)}`, 3, 15 * 60 * 1000).ok)
    return json({ error: "Demasiados envíos. Espera unos minutos." }, 429);
  try {
    await sendLoginLink(email);
  } catch {
    return json({ error: "No se pudo enviar el correo. Revisa la configuración SMTP." }, 502);
  }
  return json({ ok: true });
});

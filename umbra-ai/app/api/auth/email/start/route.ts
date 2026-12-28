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
  if (!config.email.enabled) return json({ error: "Email sign-in is not configured on this server." }, 503);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Enter a valid email." }, 400);
  const email = normalizeEmail(p.data.email);
  if (!rateLimit(`em:${clientKey(req)}`, 5, 15 * 60 * 1000).ok || !rateLimit(`em:${sha256(email)}`, 3, 15 * 60 * 1000).ok)
    return json({ error: "Too many emails sent. Wait a few minutes." }, 429);
  try {
    await sendLoginLink(email);
  } catch {
    return json({ error: "Could not send the email. Check the SMTP settings." }, 502);
  }
  return json({ ok: true });
});

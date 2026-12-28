import { config } from "@/lib/config";
import { scryptHash, subjectHash } from "@/lib/crypto";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { createSession, findOrCreateUser } from "@/lib/session";
import { newPassphrase } from "@/lib/auth/passphrase";

export const dynamic = "force-dynamic";

/** Creates a passphrase account and signs it in. The phrase is returned once and never stored. */
export const POST = route("/api/auth/passphrase/new", async (req) => {
  if (!config.passphrase.enabled || !config.allowRegistration) return json({ error: "Registration is disabled" }, 403);
  if (!rateLimit(`reg:${clientKey(req)}`, 5, 60 * 60 * 1000).ok)
    return json({ error: "Too many accounts created from this connection. Try again later." }, 429);
  const phrase = newPassphrase();
  const user = findOrCreateUser("passphrase", subjectHash("passphrase", phrase), await scryptHash(phrase));
  if (!user) return json({ error: "Registration is disabled" }, 403);
  await createSession(user.id);
  return json({ phrase });
});

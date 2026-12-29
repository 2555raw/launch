import { verifyRegistrationResponse, type RegistrationResponseJSON } from "@simplewebauthn/server";
import { config } from "@/lib/config";
import { subjectHash } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { createSession, findOrCreateUser } from "@/lib/session";
import { rp, takeChallenge } from "@/lib/auth/passkey";

export const dynamic = "force-dynamic";

export const POST = route("/api/auth/passkey/register/verify", async (req) => {
  if (!config.passkey.enabled || config.wallet.evmOnly || !config.allowRegistration) return json({ error: "Registration is disabled" }, 403);
  if (!rateLimit(`pk-regv:${clientKey(req)}`, 10, 60 * 60 * 1000).ok)
    return json({ error: "Too many attempts. Try again later." }, 429);
  const pending = await takeChallenge("register");
  if (!pending) return json({ error: "The request expired. Try again." }, 400);
  const body = (await req.json().catch(() => null)) as RegistrationResponseJSON | null;
  if (!body || typeof body.id !== "string") return json({ error: "Invalid passkey" }, 400);
  const { rpID, origin } = rp();
  let verification;
  try {
    verification = await verifyRegistrationResponse({ response: body, expectedChallenge: pending.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: false });
  } catch {
    return json({ error: "Could not verify the passkey." }, 400);
  }
  if (!verification.verified || !verification.registrationInfo) return json({ error: "Could not verify the passkey." }, 400);
  const { credential } = verification.registrationInfo;
  const db = getDb();
  if (db.prepare("SELECT 1 FROM passkeys WHERE credential_id = ?").get(credential.id)) return json({ error: "This passkey is already registered." }, 409);
  const user = findOrCreateUser("passkey", subjectHash("passkey", credential.id));
  if (!user) return json({ error: "Registration is disabled" }, 403);
  db.prepare("INSERT INTO passkeys (credential_id, user_id, public_key, counter, created_at) VALUES (?, ?, ?, ?, ?)").run(
    credential.id, user.id, Buffer.from(credential.publicKey), credential.counter, Date.now(),
  );
  await createSession(user.id);
  return json({ ok: true });
});

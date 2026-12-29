import { verifyAuthenticationResponse, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { config } from "@/lib/config";
import { getDb } from "@/lib/db";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { createSession } from "@/lib/session";
import { rp, takeChallenge } from "@/lib/auth/passkey";

export const dynamic = "force-dynamic";

export const POST = route("/api/auth/passkey/login/verify", async (req) => {
  if (!config.passkey.enabled || config.wallet.evmOnly) return json({ error: "Sign-in method disabled" }, 403);
  if (!rateLimit(`pk-loginv:${clientKey(req)}`, 20, 15 * 60 * 1000).ok) return json({ error: "Too many attempts. Wait 15 minutes." }, 429);
  const pending = await takeChallenge("login");
  if (!pending) return json({ error: "The request expired. Try again." }, 400);
  const body = (await req.json().catch(() => null)) as AuthenticationResponseJSON | null;
  if (!body || typeof body.id !== "string") return json({ error: "Invalid passkey" }, 400);
  const db = getDb();
  const row = db.prepare("SELECT user_id, public_key, counter FROM passkeys WHERE credential_id = ?").get(body.id) as
    | { user_id: string; public_key: Uint8Array; counter: number }
    | undefined;
  if (!row) return json({ error: "No account exists for this passkey." }, 401);
  const { rpID, origin } = rp();
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: body,
      expectedChallenge: pending.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: { id: body.id, publicKey: new Uint8Array(row.public_key), counter: row.counter },
      requireUserVerification: false,
    });
  } catch {
    return json({ error: "Could not verify the passkey." }, 401);
  }
  if (!verification.verified) return json({ error: "Could not verify the passkey." }, 401);
  const now = Date.now();
  db.prepare("UPDATE passkeys SET counter = ? WHERE credential_id = ?").run(verification.authenticationInfo.newCounter, body.id);
  db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(now, row.user_id);
  await createSession(row.user_id);
  return json({ ok: true });
});

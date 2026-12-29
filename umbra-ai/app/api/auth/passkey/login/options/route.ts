import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { config } from "@/lib/config";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { rp, saveChallenge } from "@/lib/auth/passkey";

export const dynamic = "force-dynamic";

/** Starts a passkey sign-in. No account is named: the device offers its own passkeys. */
export const POST = route("/api/auth/passkey/login/options", async (req) => {
  if (!config.passkey.enabled || config.wallet.evmOnly) return json({ error: "Sign-in method disabled" }, 403);
  if (!rateLimit(`pk-login:${clientKey(req)}`, 20, 15 * 60 * 1000).ok) return json({ error: "Too many attempts. Wait 15 minutes." }, 429);
  const options = await generateAuthenticationOptions({ rpID: rp().rpID, userVerification: "preferred" });
  await saveChallenge(options.challenge, "login");
  return json(options);
});

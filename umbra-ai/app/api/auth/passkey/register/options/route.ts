import { generateRegistrationOptions } from "@simplewebauthn/server";
import { config } from "@/lib/config";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { rp, saveChallenge } from "@/lib/auth/passkey";

export const dynamic = "force-dynamic";

/** Starts creating an anonymous account kept in a passkey. */
export const POST = route("/api/auth/passkey/register/options", async (req) => {
  if (!config.passkey.enabled || config.wallet.evmOnly || !config.allowRegistration) return json({ error: "Registration is disabled" }, 403);
  if (!rateLimit(`pk-reg:${clientKey(req)}`, 10, 60 * 60 * 1000).ok)
    return json({ error: "Too many attempts. Try again later." }, 429);
  const { rpID, rpName } = rp();
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: "Forgotn account",
    userDisplayName: "Forgotn",
    attestationType: "none",
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  });
  await saveChallenge(options.challenge, "register");
  return json(options);
});

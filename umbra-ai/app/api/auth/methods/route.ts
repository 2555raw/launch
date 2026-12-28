import { config } from "@/lib/config";
import { json } from "@/lib/http";
import { route } from "@/lib/route";

export const dynamic = "force-dynamic";

/** Which sign-in methods this server has configured. */
export const GET = route("/api/auth/methods", async () =>
  json({
    google: config.google.enabled,
    email: config.email.enabled,
    passphrase: config.passphrase.enabled,
    wallet: config.wallet.enabled,
    registration: config.allowRegistration,
  }),
);

import { config } from "@/lib/config";
import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { gateInfo } from "@/lib/chain-server";

export const dynamic = "force-dynamic";

/** Which sign-in methods this server has configured. */
export const GET = route("/api/auth/methods", async () =>
  json({
    passkey: config.passkey.enabled && !config.wallet.evmOnly,
    passphrase: config.passphrase.enabled,
    wallet: config.wallet.enabled,
    solana: config.wallet.enabled && !config.wallet.evmOnly,
    gate: await gateInfo(),
    registration: config.allowRegistration,
  }),
);

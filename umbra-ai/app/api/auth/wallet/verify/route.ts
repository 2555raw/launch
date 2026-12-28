import { z } from "zod";
import { config } from "@/lib/config";
import { subjectHash } from "@/lib/crypto";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { createSession, findOrCreateUser } from "@/lib/session";
import { verifyChallenge } from "@/lib/auth/wallet";
import { checkGate } from "@/lib/chain-server";

export const dynamic = "force-dynamic";
const Body = z.object({ nonce: z.string().min(8).max(32), signature: z.string().min(40).max(2000) });

export const POST = route("/api/auth/wallet/verify", async (req) => {
  if (!config.wallet.enabled) return json({ error: "Sign-in method disabled" }, 403);
  if (!rateLimit(`wvf:${clientKey(req)}`, 20, 15 * 60 * 1000).ok) return json({ error: "Too many attempts" }, 429);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Invalid request" }, 400);
  const ch = await verifyChallenge(p.data.nonce, p.data.signature);
  if (!ch) return json({ error: "The signature is invalid or has expired. Try again." }, 401);
  if (ch.chain === "evm") {
    const denied = await checkGate(ch.address as `0x${string}`);
    if (denied) return json({ error: denied }, 403);
  } else if (config.wallet.evmOnly) {
    return json({ error: "Only Robinhood Chain wallets can sign in on this server" }, 403);
  }
  const subject = ch.chain === "evm" ? ch.address.toLowerCase() : ch.address;
  const user = findOrCreateUser(ch.chain, subjectHash(ch.chain, subject));
  if (!user) return json({ error: "Registration is disabled" }, 403);
  await createSession(user.id);
  return json({ ok: true });
});

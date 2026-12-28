import { z } from "zod";
import { config } from "@/lib/config";
import { clientKey, json } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { route } from "@/lib/route";
import { createChallenge, normalizeAddress } from "@/lib/auth/wallet";

export const dynamic = "force-dynamic";
const Body = z.object({
  chain: z.enum(["evm", "solana"]),
  address: z.string().min(20).max(64),
});

export const POST = route("/api/auth/wallet/challenge", async (req) => {
  if (!config.wallet.enabled) return json({ error: "Sign-in method disabled" }, 403);
  if (!rateLimit(`wch:${clientKey(req)}`, 20, 15 * 60 * 1000).ok) return json({ error: "Too many attempts" }, 429);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Invalid request" }, 400);
  const address = normalizeAddress(p.data.chain, p.data.address);
  if (!address) return json({ error: "Invalid address" }, 400);
  if (p.data.chain === "solana" && config.wallet.evmOnly) return json({ error: "Only Robinhood Chain wallets can sign in on this server" }, 403);
  return json(createChallenge(p.data.chain, address));
});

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
  chainId: z.number().int().positive().max(10 ** 12).optional(),
});

export const POST = route("/api/auth/wallet/challenge", async (req) => {
  if (!config.wallet.enabled) return json({ error: "Método desactivado" }, 403);
  if (!rateLimit(`wch:${clientKey(req)}`, 20, 15 * 60 * 1000).ok) return json({ error: "Demasiados intentos" }, 429);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Petición no válida" }, 400);
  const address = normalizeAddress(p.data.chain, p.data.address);
  if (!address) return json({ error: "Dirección no válida" }, 400);
  return json(createChallenge(p.data.chain, address, p.data.chainId));
});

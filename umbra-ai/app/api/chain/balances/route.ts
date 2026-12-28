import { z } from "zod";
import { getAddress, isAddress } from "viem";
import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { rateLimit } from "@/lib/ratelimit";
import { getSessionUser } from "@/lib/session";
import { balances } from "@/lib/chain-server";

export const dynamic = "force-dynamic";
const Body = z.object({ address: z.string().min(40).max(42) });

/**
 * Balances on Robinhood Chain for an address the browser sends. Signed-in
 * users only. The address is used for this one RPC read and is never stored
 * or logged.
 */
export const POST = route("/api/chain/balances", async (req) => {
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first" }, 401);
  if (!rateLimit(`bal:${user.id}`, 30, 60 * 1000).ok) return json({ error: "Too many requests" }, 429);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success || !isAddress(p.data.address, { strict: false })) return json({ error: "Invalid address" }, 400);
  try {
    return json(await balances(getAddress(p.data.address)));
  } catch {
    return json({ error: "Could not reach Robinhood Chain" }, 502);
  }
});

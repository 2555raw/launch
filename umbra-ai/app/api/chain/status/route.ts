import { json } from "@/lib/http";
import { route } from "@/lib/route";
import { ROBINHOOD_CHAIN } from "@/lib/chain";
import { chainStatus, gateInfo } from "@/lib/chain-server";

export const dynamic = "force-dynamic";

let cache: { at: number; body: unknown } | null = null;

/** Live Robinhood Chain status read by this server from the RPC (cached 10 s). */
export const GET = route("/api/chain/status", async () => {
  if (cache && Date.now() - cache.at < 10_000) return json(cache.body);
  const gate = await gateInfo();
  try {
    const s = await chainStatus();
    const body = { ok: s.chainId === ROBINHOOD_CHAIN.id, name: ROBINHOOD_CHAIN.name, ...s, explorer: ROBINHOOD_CHAIN.explorer, gate };
    cache = { at: Date.now(), body };
    return json(body);
  } catch {
    return json({ ok: false, name: ROBINHOOD_CHAIN.name, chainId: ROBINHOOD_CHAIN.id, explorer: ROBINHOOD_CHAIN.explorer, gate, error: "RPC unreachable" });
  }
});

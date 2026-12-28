import "server-only";
import { createPublicClient, erc20Abi, formatUnits, http, parseUnits, type Address } from "viem";
import { ROBINHOOD_CHAIN } from "./chain";

/**
 * Server-side reads from Robinhood Chain. The RPC operator sees this server's
 * IP and the address being read; the address is never logged or stored here.
 *
 * Optional token gate: with ROBINHOOD_GATE_TOKEN set, a wallet can only sign
 * in if it holds at least ROBINHOOD_GATE_MIN of that ERC-20 on Robinhood Chain
 * (or of ETH, with ROBINHOOD_GATE_TOKEN=native).
 */
const env = process.env;
export const chainConfig = {
  rpcUrl: env.ROBINHOOD_RPC_URL || ROBINHOOD_CHAIN.rpcUrl,
  gateToken: (env.ROBINHOOD_GATE_TOKEN || "").trim(),
  gateMin: (env.ROBINHOOD_GATE_MIN || "").trim() || "1",
  gateName: env.ROBINHOOD_GATE_NAME || "",
};

export const client = createPublicClient({
  chain: {
    id: ROBINHOOD_CHAIN.id,
    name: ROBINHOOD_CHAIN.name,
    nativeCurrency: ROBINHOOD_CHAIN.nativeCurrency,
    rpcUrls: { default: { http: [chainConfig.rpcUrl] } },
  },
  transport: http(chainConfig.rpcUrl, { timeout: 8000, retryCount: 1 }),
});

let tokenMeta: { symbol: string; decimals: number } | null = null;
async function gateMeta() {
  if (chainConfig.gateToken === "native") return { symbol: "ETH", decimals: 18 };
  if (!tokenMeta) {
    const t = chainConfig.gateToken as Address;
    const [symbol, decimals] = await Promise.all([
      client.readContract({ address: t, abi: erc20Abi, functionName: "symbol" }),
      client.readContract({ address: t, abi: erc20Abi, functionName: "decimals" }),
    ]);
    tokenMeta = { symbol, decimals };
  }
  return tokenMeta;
}

export async function gateInfo() {
  if (!chainConfig.gateToken) return null;
  try {
    const m = await gateMeta();
    return { token: chainConfig.gateToken, symbol: chainConfig.gateName || m.symbol, min: chainConfig.gateMin };
  } catch {
    return { token: chainConfig.gateToken, symbol: chainConfig.gateName || "token", min: chainConfig.gateMin };
  }
}

async function balanceOf(address: Address) {
  if (chainConfig.gateToken === "native") return client.getBalance({ address });
  return client.readContract({ address: chainConfig.gateToken as Address, abi: erc20Abi, functionName: "balanceOf", args: [address] });
}

/** null = allowed; string = reason it is not. */
export async function checkGate(address: Address): Promise<string | null> {
  if (!chainConfig.gateToken) return null;
  try {
    const m = await gateMeta();
    const bal = await balanceOf(address);
    const need = parseUnits(chainConfig.gateMin, m.decimals);
    if (bal >= need) return null;
    return `To sign in you need at least ${chainConfig.gateMin} ${chainConfig.gateName || m.symbol} on Robinhood Chain. This wallet holds ${formatUnits(bal, m.decimals)}.`;
  } catch {
    return "Could not check the balance on Robinhood Chain. Try again.";
  }
}

export async function chainStatus() {
  const [block, gasPrice, chainId] = await Promise.all([client.getBlockNumber(), client.getGasPrice(), client.getChainId()]);
  return { chainId, block: block.toString(), gasGwei: Number(formatUnits(gasPrice, 9)).toFixed(4) };
}

export async function balances(address: Address) {
  const eth = await client.getBalance({ address });
  const tokens = await Promise.all(
    ROBINHOOD_CHAIN.tokens.map(async (t) => {
      const b = await client.readContract({ address: t.address as Address, abi: erc20Abi, functionName: "balanceOf", args: [address] }).catch(() => null);
      return { symbol: t.symbol, address: t.address, balance: b == null ? null : formatUnits(b, t.decimals) };
    }),
  );
  const gate = chainConfig.gateToken && chainConfig.gateToken !== "native" && !ROBINHOOD_CHAIN.tokens.some((t) => t.address.toLowerCase() === chainConfig.gateToken.toLowerCase())
    ? await (async () => {
        const m = await gateMeta().catch(() => null);
        if (!m) return null;
        const b = await balanceOf(address).catch(() => null);
        return { symbol: chainConfig.gateName || m.symbol, address: chainConfig.gateToken, balance: b == null ? null : formatUnits(b, m.decimals) };
      })()
    : null;
  return { eth: formatUnits(eth, 18), tokens: gate ? [...tokens, gate] : tokens };
}

// Minimal client for the public LI.FI API (https://docs.li.fi): token lists, quotes and transfer status.
const API = "https://li.quest/v1";
/** Name sent with every quote so LI.FI can attribute volume. No fee is added. */
export const INTEGRATOR = "kite-icons";
export const NATIVE = "0x0000000000000000000000000000000000000000";

export type Chain = { id: number; name: string; short: string; logo: string; explorer: string };

export const CHAINS: Chain[] = [
  { id: 1, name: "Ethereum", short: "ETH", logo: "https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/ethereum.svg", explorer: "https://etherscan.io" },
  { id: 8453, name: "Base", short: "Base", logo: "https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/base.svg", explorer: "https://basescan.org" },
  { id: 42161, name: "Arbitrum", short: "ARB", logo: "https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/arbitrum.svg", explorer: "https://arbiscan.io" },
  { id: 10, name: "Optimism", short: "OP", logo: "https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/optimism.svg", explorer: "https://optimistic.etherscan.io" },
  { id: 137, name: "Polygon", short: "POL", logo: "https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/polygon.svg", explorer: "https://polygonscan.com" },
  { id: 56, name: "BNB Chain", short: "BNB", logo: "https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/bsc.svg", explorer: "https://bscscan.com" },
];
export const chainById = (id: number) => CHAINS.find((c) => c.id === id);

export type Token = {
  chainId: number;
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  priceUSD?: string;
  logoURI?: string;
};

export type Quote = {
  tool: string;
  toolDetails: { name: string; logoURI?: string };
  estimate: {
    toAmount: string;
    toAmountMin: string;
    approvalAddress: string;
    executionDuration: number;
    fromAmountUSD?: string;
    toAmountUSD?: string;
    gasCosts?: { amountUSD?: string }[];
    feeCosts?: { amountUSD?: string }[];
  };
  transactionRequest: { to: string; data: string; value: string; gasLimit?: string; gasPrice?: string; chainId: number };
};

export type TransferStatus = "NOT_FOUND" | "INVALID" | "PENDING" | "DONE" | "FAILED";

/** Tokens most people look for first; the rest of each verified list follows, sorted by symbol. */
const POPULAR = ["ETH", "USDC", "USDT", "WETH", "DAI", "WBTC", "cbBTC", "POL", "BNB", "ARB", "OP", "USDe", "LINK", "UNI", "AAVE"];

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { message?: string }).message ?? `Request failed (${res.status})`);
  return body as T;
}

export async function fetchTokens(chainIds: number[]): Promise<Record<number, Token[]>> {
  const data = await getJson<{ tokens: Record<string, (Token & { verificationStatus?: string })[]> }>(
    `${API}/tokens?chains=${chainIds.join(",")}`,
  );
  const out: Record<number, Token[]> = {};
  for (const [id, list] of Object.entries(data.tokens)) {
    const verified = list.filter((t) => t.verificationStatus === "verified" || t.address === NATIVE);
    const rank = (t: Token) => {
      const i = POPULAR.indexOf(t.symbol);
      return i === -1 ? POPULAR.length : i;
    };
    out[Number(id)] = verified.sort((a, b) => rank(a) - rank(b) || a.symbol.localeCompare(b.symbol));
  }
  return out;
}

export type QuoteParams = {
  fromChain: number;
  toChain: number;
  fromToken: string;
  toToken: string;
  fromAmount: string;
  fromAddress: string;
  slippage: number;
};

export function fetchQuote(p: QuoteParams, signal?: AbortSignal) {
  const q = new URLSearchParams({
    fromChain: String(p.fromChain),
    toChain: String(p.toChain),
    fromToken: p.fromToken,
    toToken: p.toToken,
    fromAmount: p.fromAmount,
    fromAddress: p.fromAddress,
    integrator: INTEGRATOR,
    slippage: String(p.slippage),
    order: "RECOMMENDED",
  });
  return getJson<Quote>(`${API}/quote?${q}`, signal);
}

export function fetchStatus(txHash: string, fromChain: number, toChain: number, bridge: string) {
  const q = new URLSearchParams({ txHash, fromChain: String(fromChain), toChain: String(toChain), bridge });
  return getJson<{ status: TransferStatus; substatusMessage?: string }>(`${API}/status?${q}`);
}

import { NextResponse } from "next/server";

// Forwards the browser's Solana JSON-RPC calls to RPC_URL, so a paid RPC key never
// reaches the page. Only the methods the app uses are let through.
const ALLOWED = new Set([
  "getAccountInfo",
  "getMultipleAccounts",
  "getBalance",
  "getLatestBlockhash",
  "getBlockHeight",
  "getSlot",
  "getEpochInfo",
  "getFeeForMessage",
  "getMinimumBalanceForRentExemption",
  "getRecentPrioritizationFees",
  "getSignatureStatuses",
  "getTokenAccountBalance",
  "getTokenAccountsByOwner",
  "getParsedTokenAccountsByOwner",
  "getTokenSupply",
  "getAddressLookupTable",
  "isBlockhashValid",
  "sendTransaction",
  "simulateTransaction",
  "getVersion",
  "getGenesisHash",
]);

const RPC = process.env.RPC_URL || "https://api.mainnet-beta.solana.com";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const calls = Array.isArray(body) ? body : [body];
  if (calls.length > 20) return NextResponse.json({ error: "batch too large" }, { status: 400 });
  for (const c of calls) {
    const m = (c as { method?: string })?.method;
    if (!m || !ALLOWED.has(m)) {
      return NextResponse.json({ jsonrpc: "2.0", id: (c as { id?: unknown })?.id ?? null, error: { code: -32601, message: `method not allowed: ${m}` } }, { status: 403 });
    }
  }
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return new NextResponse(await res.text(), {
    status: res.status,
    headers: { "content-type": "application/json" },
  });
}

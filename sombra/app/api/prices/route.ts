// ZEC and SOL prices for the status bar. Fetched by Zelly's server, so the browser never calls a price API.
export const revalidate = 60;

type P = { usd: number; change: number };

export async function GET() {
  try {
    const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=zcash,solana&vs_currencies=usd&include_24hr_change=true", {
      next: { revalidate: 60 },
      headers: { accept: "application/json" },
    });
    const j = (await r.json()) as Record<string, { usd: number; usd_24h_change: number }>;
    const pick = (id: string): P | null => (j[id] ? { usd: j[id].usd, change: j[id].usd_24h_change } : null);
    return Response.json({ zec: pick("zcash"), sol: pick("solana") }, { headers: { "cache-control": "public, s-maxage=60" } });
  } catch {
    return Response.json({ zec: null, sol: null }, { status: 502 });
  }
}

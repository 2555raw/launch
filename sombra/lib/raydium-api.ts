import { LAUNCH_API, PLATFORM_ID, ZEC_CONFIG_ID } from "./config";
import type { Coin } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toCoin(r: any): Coin {
  const rate = Number(r.finishingRate) || 0;
  return {
    mint: r.mint,
    poolId: r.poolId,
    name: String(r.name ?? ""),
    symbol: String(r.symbol ?? ""),
    description: String(r.description ?? ""),
    imgUrl: String(r.imgUrl ?? ""),
    creator: r.creator,
    createAt: Number(r.createAt) || 0,
    marketCap: Number(r.marketCap) || 0,
    volumeU: Number(r.volumeU) || 0,
    finishingRate: Math.min(100, rate),
    migrated: rate >= 100,
    website: r.website || undefined,
    twitter: r.twitter || undefined,
    telegram: r.telegram || undefined,
  };
}

export type Sort = "lastTrade" | "marketCap" | "new";
export const SORTS: Sort[] = ["lastTrade", "marketCap", "new"];

async function fetchRaw(sort: Sort, size: number): Promise<Coin[]> {
  const url = `${LAUNCH_API}/get/list?platformId=${PLATFORM_ID}&sort=${sort}&size=${size}&mintType=default&includeNsfw=false`;
  const res = await fetch(url, { next: { revalidate: 15 } });
  if (!res.ok) throw new Error(`LaunchLab ${res.status}`);
  const j = await res.json();
  // Only coins on the ZEC curve: those are the ones this site can trade.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (j?.data?.rows ?? []).filter((r: any) => r.configId === ZEC_CONFIG_ID).map(toCoin);
}

export async function fetchCoins(sort: Sort = "lastTrade", size = 60): Promise<Coin[]> {
  if (sort !== "marketCap") return fetchRaw(sort, size);
  // Sorting by market cap across a shared platform buries ZEC coins under SOL ones, so take
  // the ZEC coins that traded or launched lately and rank them here.
  const [a, b] = await Promise.all([fetchRaw("lastTrade", 100), fetchRaw("new", 100)]);
  const seen = new Map<string, Coin>();
  for (const c of [...a, ...b]) seen.set(c.mint, c);
  return [...seen.values()].sort((x, y) => y.marketCap - x.marketCap).slice(0, size);
}

export async function fetchCoin(mint: string): Promise<Coin | null> {
  const res = await fetch(`${LAUNCH_API}/get/by/mints?ids=${encodeURIComponent(mint)}`, {
    next: { revalidate: 10 },
  });
  if (!res.ok) return null;
  const j = await res.json();
  const r = j?.data?.rows?.[0];
  return r ? toCoin(r) : null;
}

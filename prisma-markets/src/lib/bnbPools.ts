import { useQuery } from '@tanstack/react-query'

export type PoolInfo = { address: string; change24h: number | null; liquidity: number; dex: string; pair: string; url: string; volume24h: number }
type Pair = { dexId?: string; pairAddress?: string; url?: string; baseToken?: { address?: string }; priceChange?: { h24?: number }; liquidity?: { usd?: number }; volume?: { h24?: number } }

const DEX_NAMES: Record<string, string> = { pancakeswap: 'PancakeSwap', uniswap: 'Uniswap', thena: 'Thena', biswap: 'Biswap', apeswap: 'ApeSwap', sushiswap: 'SushiSwap' }
export const dexName = (id: string) => DEX_NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1)

// The most liquid DexScreener pool of each BNB Chain token: its liquidity, DEX, link and 24h change.
export function useBnbPools(addrs: string[]) {
  const list = [...new Set(addrs.map((a) => a.toLowerCase()))].sort()
  return useQuery({
    queryKey: ['bnb-pools', list.join(',')],
    enabled: list.length > 0,
    staleTime: 60_000,
    refetchInterval: 120_000,
    queryFn: async () => {
      const out: Record<string, PoolInfo> = {}
      for (let i = 0; i < list.length; i += 30) {
        const r = await fetch(`https://api.dexscreener.com/tokens/v1/bsc/${list.slice(i, i + 30).join(',')}`)
        if (!r.ok) continue
        for (const p of (await r.json()) as Pair[]) {
          const a = p.baseToken?.address?.toLowerCase()
          const liq = p.liquidity?.usd ?? 0
          if (!a || !list.includes(a) || (out[a] && out[a].liquidity >= liq)) continue
          out[a] = { address: a, change24h: p.priceChange?.h24 ?? null, liquidity: liq, dex: dexName(p.dexId ?? ''), pair: p.pairAddress ?? '', url: p.url ?? `https://dexscreener.com/bsc/${a}`, volume24h: p.volume?.h24 ?? 0 }
        }
      }
      return out
    },
  })
}

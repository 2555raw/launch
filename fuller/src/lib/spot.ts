// Tokenized shares you can hold on BNB Chain: Ondo Global Markets tokens, one per share, backed by the real stock.
// Addresses come from Ondo's own list (linked from docs.ondo.finance/addresses, BSC column) and match BscScan.
// Hong Kong listings (Tencent, Xiaomi, Pop Mart, MiniMax, Zhipu) have no Ondo token; their bStocks are not
// listed with addresses by any official page, so they are left out rather than guessed.
import { useQuery } from '@tanstack/react-query'
import { erc20Abi, formatUnits, getAddress, type Address } from 'viem'
import { bscClient } from './bsc'
import { PERP_MARKETS, type PerpMarket } from './aster'

const ONDO: Record<string, string> = {
  BABA: '0xd5964f3fcee8d649995ab88f04b8982539c282d2',
  FUTU: '0x5acf40056ed51c8bbcd1b125ef803581ac89a627',
}
export type SpotToken = { m: PerpMarket; token: Address; symbol: string }
export const SPOT: SpotToken[] = PERP_MARKETS.filter((m) => ONDO[m.ticker]).map((m) => ({ m, token: getAddress(ONDO[m.ticker]), symbol: `${m.ticker}on` }))
export const SPOT_MISSING = PERP_MARKETS.filter((m) => !ONDO[m.ticker])


// What each contract says it is, read from BNB Chain, so a wrong address would show up as a mismatch.
export const useSpotCheck = () => useQuery({
  queryKey: ['spot-check'], staleTime: Infinity, retry: 1,
  queryFn: async () => {
    const r = await bscClient().multicall({ contracts: SPOT.map((s) => ({ address: s.token, abi: erc20Abi, functionName: 'symbol' as const })) })
    return Object.fromEntries(SPOT.map((s, i) => [s.token, r[i].status === 'success' && r[i].result === s.symbol]))
  },
})

export const useSpotBalances = (user?: Address) => useQuery({
  queryKey: ['spot-balances', user], enabled: !!user, refetchInterval: 30_000,
  queryFn: async () => {
    const r = await bscClient().multicall({ contracts: SPOT.map((s) => ({ address: s.token, abi: erc20Abi, functionName: 'balanceOf' as const, args: [user!] })) })
    return Object.fromEntries(SPOT.map((s, i) => [s.token, r[i].status === 'success' ? +formatUnits(r[i].result as bigint, 18) : 0]))
  },
})

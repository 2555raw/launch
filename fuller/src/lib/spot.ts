// Tokenized shares you can hold on BNB Chain: Ondo Global Markets tokens, one per share, backed by the real stock.
// Addresses come from Ondo's own list (linked from docs.ondo.finance/addresses, BSC column) and match BscScan.
// Hong Kong listings (Tencent, Xiaomi, Pop Mart, MiniMax, Zhipu) have no Ondo token; their bStocks are not
// listed with addresses by any official page, so they are left out rather than guessed.
import { useQuery } from '@tanstack/react-query'
import { erc20Abi, formatUnits, getAddress, type Address } from 'viem'
import { bscClient, USDT } from './bsc'
import { PERP_MARKETS, type PerpMarket } from './aster'

const ONDO: Record<string, string> = {
  BABA: '0xd5964f3fcee8d649995ab88f04b8982539c282d2',
  FUTU: '0x5acf40056ed51c8bbcd1b125ef803581ac89a627',
  TSLA: '0x2494b603319d4d9f9715c9f4496d9e0364b59d93',
  NVDA: '0xa9ee28c80f960b889dfbd1902055218cba016f75',
  AAPL: '0x390a684ef9cade28a7ad0dfa61ab1eb3842618c4',
  AMZN: '0x4553cfe1c09f37f38b12dc509f676964e392f8fc',
  META: '0xd7df5863a3e742f0c767768cdfcb63f09e0422f6',
  MSFT: '0x6bfe75d1ad432050ea973c3a3dcd88f02e2444c3',
  GOOGL: '0x091fc7778e6932d4009b087b191d1ee3bac5729a',
  AMD: '0x9f16e46c73b43bdb70861247d537bee4ea18f639',
  PLTR: '0x9351abd19f42101dd36025e495b98e910b255d78',
  NFLX: '0x7048f5227b032326cc8dbc53cf3fddd947a2c757',
  COIN: '0xf8589b526fdd65f7f301c605a6e04f0f1b4b3620',
  MSTR: '0x7313ea16493b2f55054df0131a3a14b043ec8992',
  CRCL: '0x992879cd8ce0c312d98648875b5a8d6d042cbf34',
  AVGO: '0x0ed2e3180edf393e6bf8db124bd15ddd54de150a',
  INTC: '0xa528caaa2f96090e379d43f90834c75df54d6e74',
  MU: '0x8b6acf6041a81567f012ff6a4c6d96d5818d74bf',
  ORCL: '0x03e4bd1ea53f1da84513da0319d1f03dd1bbcf93',
  UBER: '0xde9d6036fca870f7efc5a82722ae694c371ac909',
  JPM: '0x317bf42b43a394860718266dec445dcc9fd9da49',
  DIS: '0xeee9eee593cb8f7946260b4066cba7907f40acfa',
  GME: '0xdabb9aff4cf02f26d2014e4ca9f94ac6fe6572a3',
  RKLB: '0xb4D695569236273745B4CD54B539b1b9Cc1513af',
}
export type SpotToken = { m: PerpMarket; token: Address; symbol: string }
export const SPOT: SpotToken[] = PERP_MARKETS.filter((m) => ONDO[m.ticker]).map((m) => ({ m, token: getAddress(ONDO[m.ticker]), symbol: `${m.ticker}on` }))
export const SPOT_MISSING = PERP_MARKETS.filter((m) => !ONDO[m.ticker])

export const pancakeBuy = (token: Address) => `https://pancakeswap.finance/swap?chain=bsc&inputCurrency=${USDT}&outputCurrency=${token}`
export const pancakeSell = (token: Address) => `https://pancakeswap.finance/swap?chain=bsc&inputCurrency=${token}&outputCurrency=${USDT}`
export const BRIDGE_URL = `https://stargate.finance/bridge?dstChain=bsc&dstToken=${USDT}`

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

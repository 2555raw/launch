// Chinese stock tokens a launch can be paired with. Flap's Portal decides which it accepts: these six return
// enabled from getQuoteTokenConfiguration, and the launch page asks again every time it opens.
// The other Chinese stock tokens on BNB Chain (JD, Baidu, NIO, Futu and so on) are refused by the Portal.
import { useQuery } from '@tanstack/react-query'
import { decodeAbiParameters, encodeFunctionData, parseAbi, type Address } from 'viem'
import { FLAP_PORTAL } from '../../scripts/perps-addresses.mjs'
import { bscClient } from './bsc'

export type StockKey = 'BABAB' | 'TENCENTB' | 'PDDB' | 'BILIon' | 'MINIMAXB' | 'ZHIPUB'
export type Stock = { key: StockKey; ticker: string; name: string; zh: string; issuer: string; token: Address; logo: string }
const s = (key: StockKey, ticker: string, name: string, zh: string, token: string): Stock => ({ key, ticker, name, zh, issuer: key.endsWith('on') ? 'Ondo' : 'bStocks', token: token as Address, logo: `/logos/perps/${ticker}.webp` })
export const STOCKS: Stock[] = [
  s('BABAB', 'BABA', 'Alibaba', '阿里巴巴', '0x4eF9d3062c7F6ebA4AAE4990c5036598C6eff4ec'),
  s('TENCENTB', 'TENCENT', 'Tencent', '腾讯', '0x05296f8EdE17A56fF900213B5A973f280f94a599'),
  s('PDDB', 'PDD', 'PDD Holdings', '拼多多', '0x95b0409679B55C31772daA2fB4bEE7B125B77521'),
  s('BILIon', 'BILI', 'Bilibili', '哔哩哔哩', '0x91fc7371d6dE682A1e8CFcB4EB7dA693312A03a4'),
  s('MINIMAXB', 'MINIMAX', 'MiniMax', 'MiniMax', '0xE5f1aC04227347Fb57542E627C117c1E61b787Ea'),
  s('ZHIPUB', 'ZHIPU', 'Zhipu (Z.ai)', '智谱', '0xf4cB91B103F688Bac64A97C9EB78253Ac20B93A9'),
]
export const stockOf = (key?: string) => STOCKS.find((x) => x.key === key)

const abi = parseAbi(['function getQuoteTokenConfiguration(address quoteToken) view'])
export const useStockPairs = () => useQuery({
  queryKey: ['stock-pairs'], staleTime: 300_000, retry: 1,
  queryFn: async () => Object.fromEntries(await Promise.all(STOCKS.map(async (x) => {
    const { data } = await bscClient().call({ to: FLAP_PORTAL as Address, data: encodeFunctionData({ abi, args: [x.token] }) })
    return [x.key, !!data && decodeAbiParameters([{ type: 'uint256' }], data)[0] === 1n]
  }))) as Record<StockKey, boolean>,
})
export const useStockPrices = () => useQuery({
  queryKey: ['stock-prices'], staleTime: 60_000, refetchInterval: 120_000, retry: 1,
  queryFn: async () => Object.fromEntries(await Promise.all(STOCKS.map(async (x) => {
    const p = await fetch(`https://li.quest/v1/token?chain=56&token=${x.token}`).then((r) => r.json() as Promise<{ priceUSD?: string }>).then((d) => +(d.priceUSD ?? 0)).catch(() => 0)
    return [x.key, p > 0 ? p : undefined]
  }))) as Partial<Record<StockKey, number>>,
})

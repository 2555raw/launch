// The chain the index runs on: BNB Chain, with PancakeSwap v3 pools pricing and filling the stocks, USDT as
// the quote token the router takes, and the deployed factory and router.
import { isAddress, type Address } from 'viem'
import { BSC_INDEX_FACTORY_ADDRESS, BSC_INDEX_ROUTER_ADDRESS } from '../../scripts/index-addresses.mjs'

export type PoolToken = { address: Address; symbol: string; decimals: number }
export type IndexChainKey = 'bsc'
export type IndexChain = {
  key: IndexChainKey
  id: number
  name: string
  rpcUrls: string[]
  explorer: string
  dex: 'pancake-v3'
  dexName: string
  dexFactory: Address
  tiers: number[] // fee tiers (pips)
  quote: PoolToken
  feeToken: Address // the router's fee-exempt token: zero, so no wallet is exempt
  dexscreener: string
  factory: Address
  router: Address
  deployed: boolean
  factoryAddress: string
  routerAddress: string
}

const env = (k: string) => String((import.meta.env as Record<string, string | undefined>)[k] ?? '').trim()
const ZERO = '0x0000000000000000000000000000000000000000' as Address
const addr = (s: string) => (isAddress(s) ? (s as Address) : ZERO)
const mk = (c: Omit<IndexChain, 'factory' | 'router' | 'deployed'>): IndexChain => ({ ...c, factory: addr(c.factoryAddress), router: addr(c.routerAddress), deployed: isAddress(c.factoryAddress) && isAddress(c.routerAddress) })

export const BSC_INDEX = mk({
  key: 'bsc',
  id: 56,
  name: 'BNB Chain',
  rpcUrls: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.bnbchain.org'],
  explorer: 'https://bscscan.com',
  dex: 'pancake-v3',
  dexName: 'PancakeSwap v3',
  dexFactory: '0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865',
  tiers: [100, 500, 2500, 10000],
  quote: { address: '0x55d398326f99059fF775485246999027B3197955', symbol: 'USDT', decimals: 18 },
  feeToken: ZERO,
  dexscreener: 'bsc',
  factoryAddress: (env('VITE_BSC_INDEX_FACTORY_ADDRESS') || BSC_INDEX_FACTORY_ADDRESS).trim(),
  routerAddress: (env('VITE_BSC_INDEX_ROUTER_ADDRESS') || BSC_INDEX_ROUTER_ADDRESS).trim(),
})
// The index runs on BNB Chain only (PancakeSwap v3, paid in USDT).
export const INDEX_CHAINS: IndexChain[] = [BSC_INDEX]
export const DEFAULT_INDEX_CHAIN = INDEX_CHAINS[0]
// Any known chain by key (the deploy and contracts pages reach BNB Chain before it is listed).
export const indexChain = (key: string | undefined) => [BSC_INDEX].find((c) => c.key === key) ?? DEFAULT_INDEX_CHAIN
// The fee tier the router expects per leg: the PancakeSwap v3 fee.
export const legTier = (ic: IndexChain, pool: { fee: number; spacing: number }) => { void ic; return pool.fee }

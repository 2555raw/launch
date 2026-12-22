// The chains Xenetra can swap on (BNB Chain) or bridge from (the others), and the tokens offered on each.
// Every address was checked against LI.FI's token list for that chain.
import { createPublicClient, fallback, http, zeroAddress, type Address, type Chain, type PublicClient } from 'viem'
import { arbitrum, base, bsc, mainnet, optimism, polygon } from 'viem/chains'
import { bscClient } from './bsc'
import { SPOT } from './spot'
import { STOCKS } from './stocks'

export type ChainInfo = { id: number; name: string; zh: string; native: string; chain: Chain; rpc: string[]; explorer: string }
export const CHAINS: ChainInfo[] = [
  { id: 56, name: 'BNB Chain', zh: 'BNB Chain', native: 'BNB', chain: bsc, rpc: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.bnbchain.org'], explorer: 'https://bscscan.com' },
  { id: 1, name: 'Ethereum', zh: '以太坊', native: 'ETH', chain: mainnet, rpc: ['https://ethereum-rpc.publicnode.com', 'https://eth.llamarpc.com'], explorer: 'https://etherscan.io' },
  { id: 42161, name: 'Arbitrum', zh: 'Arbitrum', native: 'ETH', chain: arbitrum, rpc: ['https://arbitrum-one-rpc.publicnode.com', 'https://arb1.arbitrum.io/rpc'], explorer: 'https://arbiscan.io' },
  { id: 8453, name: 'Base', zh: 'Base', native: 'ETH', chain: base, rpc: ['https://base-rpc.publicnode.com', 'https://mainnet.base.org'], explorer: 'https://basescan.org' },
  { id: 10, name: 'Optimism', zh: 'Optimism', native: 'ETH', chain: optimism, rpc: ['https://optimism-rpc.publicnode.com', 'https://mainnet.optimism.io'], explorer: 'https://optimistic.etherscan.io' },
  { id: 137, name: 'Polygon', zh: 'Polygon', native: 'POL', chain: polygon, rpc: ['https://polygon-bor-rpc.publicnode.com', 'https://polygon-rpc.com'], explorer: 'https://polygonscan.com' },
]
export const chainOf = (id: number) => CHAINS.find((c) => c.id === id)!
export const chainLogo = (id: number) => `/logos/chains/${id}.svg`

const clients = new Map<number, PublicClient>()
export function clientFor(id: number): PublicClient {
  if (id === 56) return bscClient() as PublicClient
  if (!clients.has(id)) { const c = chainOf(id); clients.set(id, createPublicClient({ chain: c.chain, transport: fallback(c.rpc.map((u) => http(u))) }) as PublicClient) }
  return clients.get(id)!
}

export type Token = { chainId: number; address: Address; symbol: string; name: string; zh?: string; decimals: number; logo: string; share?: boolean }
const tk = (chainId: number, address: string, symbol: string, name: string, decimals: number, logo: string): Token => ({ chainId, address: address as Address, symbol, name, decimals, logo: `/logos/tokens/${logo}.png` })
export const isNative = (t: Token) => t.address === zeroAddress

// BNB Chain: the main coins, then every share token from Buy shares.
export const BSC_TOKENS: Token[] = [
  tk(56, zeroAddress, 'BNB', 'BNB', 18, 'bnb'),
  tk(56, '0x55d398326f99059fF775485246999027B3197955', 'USDT', 'Tether USD', 18, 'usdt'),
  tk(56, '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', 'USDC', 'USD Coin', 18, 'usdc'),
  tk(56, '0xc5f0f7b66764F6ec8C8Dff7BA683102295E16409', 'FDUSD', 'First Digital USD', 18, 'fdusd'),
  tk(56, '0x2170Ed0880ac9A755fd29B2688956BD959F933F8', 'ETH', 'Ethereum (BEP-20)', 18, 'eth'),
  tk(56, '0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c', 'BTCB', 'Bitcoin (BEP-20)', 18, 'btcb'),
  tk(56, '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82', 'CAKE', 'PancakeSwap', 18, 'cake'),
  ...STOCKS.map((s): Token => ({ chainId: 56, address: s.token, symbol: s.key, name: s.name, zh: s.zh, decimals: 18, logo: s.logo, share: true })),
  ...SPOT.map((s): Token => ({ chainId: 56, address: s.token, symbol: s.symbol, name: s.m.name, zh: s.m.zh, decimals: 18, logo: s.m.logo, share: true })),
]
// What can be bridged in, per source chain, and what it can arrive as on BNB Chain.
export const BRIDGE_FROM: Record<number, Token[]> = {
  1: [tk(1, zeroAddress, 'ETH', 'Ether', 18, 'eth'), tk(1, '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', 'USDC', 'USD Coin', 6, 'usdc'), tk(1, '0xdAC17F958D2ee523a2206206994597C13D831ec7', 'USDT', 'Tether USD', 6, 'usdt')],
  42161: [tk(42161, zeroAddress, 'ETH', 'Ether', 18, 'eth'), tk(42161, '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', 'USDC', 'USD Coin', 6, 'usdc'), tk(42161, '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', 'USDT0', 'USD₮0', 6, 'usdt')],
  8453: [tk(8453, zeroAddress, 'ETH', 'Ether', 18, 'eth'), tk(8453, '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', 'USDC', 'USD Coin', 6, 'usdc')],
  10: [tk(10, zeroAddress, 'ETH', 'Ether', 18, 'eth'), tk(10, '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', 'USDC', 'USD Coin', 6, 'usdc'), tk(10, '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58', 'USDT', 'Tether USD', 6, 'usdt')],
  137: [tk(137, zeroAddress, 'POL', 'Polygon', 18, 'pol'), tk(137, '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', 'USDC', 'USD Coin', 6, 'usdc'), tk(137, '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', 'USDT', 'Tether USD', 6, 'usdt')],
}
export const BRIDGE_TO: Token[] = BSC_TOKENS.slice(0, 3)
export const BRIDGE_CHAINS = CHAINS.filter((c) => c.id !== 56)

// BNB Chain: the one chain everything here runs on.
import { createPublicClient, fallback, http, type Address, type WalletClient } from 'viem'
import { bsc } from 'viem/chains'

const RPC = ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.bnbchain.org']
export const USDT = '0x55d398326f99059fF775485246999027B3197955' as Address
const client = createPublicClient({ chain: bsc, transport: fallback(RPC.map((u) => http(u))) })
export const bscClient = () => client

export type Phase = 'idle' | 'switching' | 'approving' | 'confirming' | 'pending' | 'bridging' | 'done'
type Meta = { name: string; rpcUrls: string[]; nativeCurrency: { name: string; symbol: string; decimals: number }; blockExplorerUrls?: string[] }
export type TxCtx = { walletClient: WalletClient; account: { address: Address; chainId: number }; switchChain: (id: number, meta?: Meta) => Promise<void>; onPhase: (p: Phase) => void }
export async function ensureBsc(ctx: TxCtx) {
  if (ctx.account.chainId === 56) return
  ctx.onPhase('switching')
  await ctx.switchChain(56, { name: 'BNB Chain', rpcUrls: RPC, nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 }, blockExplorerUrls: ['https://bscscan.com'] })
}

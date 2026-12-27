// Limit orders on AssetriaOrders (contracts/AssetriaOrders.sol). An order is a promise in the contract:
// swap this much of one token for at least that much of another in one Uniswap v3 pool. The tokens stay
// in the wallet until a fill, and the contract checks the limit itself, so whoever fills it cannot fill
// it worse. The page reads orders straight from the chain and signs everything in the wallet.
import { useQuery } from '@tanstack/react-query'
import { encodeFunctionData, erc20Abi, isAddress, type Abi, type Address } from 'viem'
import artifact from '../../contracts/AssetriaOrders.json'
import { ORDERS_ADDRESS as BUILT_IN } from '../../scripts/orders-address.mjs'
import { FACTORY, client, ensureChain, sendTx, type TxCtx } from './pools'

export const ORDERS_ABI = artifact.abi as Abi
export const ORDERS_BYTECODE = artifact.bytecode as `0x${string}`
export const ORDERS_FACTORY = FACTORY
const fromEnv = String(import.meta.env.VITE_ORDERS_ADDRESS ?? '').trim()
export const ORDERS_ADDRESS = (isAddress(fromEnv) ? fromEnv : isAddress(BUILT_IN) ? BUILT_IN : '') as Address | ''
export const ordersLive = () => ORDERS_ADDRESS !== ''

export type OrderStatus = 'open' | 'filled' | 'cancelled' | 'expired'
export type LimitOrder = {
  id: bigint
  owner: Address
  tokenIn: Address
  tokenOut: Address
  fee: number
  amountIn: bigint
  minOut: bigint
  tip: bigint
  received: bigint
  expiresAt: number
  status: OrderStatus
}

type Raw = readonly [Address, number, number, number, Address, Address, bigint, bigint, bigint, bigint]

export async function readOrders(owner: Address): Promise<LimitOrder[]> {
  if (!ORDERS_ADDRESS) return []
  const c = client()
  const ids = (await c.readContract({ address: ORDERS_ADDRESS, abi: ORDERS_ABI, functionName: 'ordersOf', args: [owner] })) as bigint[]
  if (!ids.length) return []
  const res = await c.multicall({ allowFailure: false, contracts: ids.map((id) => ({ address: ORDERS_ADDRESS as Address, abi: ORDERS_ABI, functionName: 'orders', args: [id] })) })
  const now = Date.now() / 1000
  return (res as unknown as Raw[])
    .map((r, i) => {
      const [own, expiresAt, fee, st, tokenIn, tokenOut, amountIn, minOut, tip, received] = r
      const status: OrderStatus = st === 2 ? 'filled' : st === 3 ? 'cancelled' : expiresAt && expiresAt < now ? 'expired' : 'open'
      return { id: ids[i], owner: own, tokenIn, tokenOut, fee, amountIn, minOut, tip, received, expiresAt, status }
    })
    .reverse()
}

export function useLimitOrders(owner: Address | undefined) {
  return useQuery({ queryKey: ['limit-orders', owner?.toLowerCase()], queryFn: () => readOrders(owner!), enabled: !!owner && ordersLive(), refetchInterval: 30_000 })
}

// What the open orders of this wallet still need from one token, so a new approval covers all of them.
export function pendingNeed(orders: LimitOrder[], token: Address) {
  return orders.filter((o) => o.status === 'open' && o.tokenIn.toLowerCase() === token.toLowerCase()).reduce((s, o) => s + o.amountIn + o.tip, 0n)
}

// Places an order. The approval is exact: what this order needs plus what the wallet's other open orders
// in the same token still need, never unlimited.
export async function placeOrder(ctx: TxCtx, o: { tokenIn: Address; tokenOut: Address; fee: number; amountIn: bigint; minOut: bigint; tip: bigint; expiresAt: number }, alreadyNeeded: bigint) {
  if (!ORDERS_ADDRESS) throw new Error('Orders are not live yet.')
  await ensureChain(ctx)
  const need = alreadyNeeded + o.amountIn + o.tip
  const allowance = await client().readContract({ address: o.tokenIn, abi: erc20Abi, functionName: 'allowance', args: [ctx.account.address, ORDERS_ADDRESS] })
  if (allowance < need) {
    ctx.onPhase('approving')
    await sendTx(ctx, o.tokenIn, encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [ORDERS_ADDRESS, need] }))
  }
  return sendTx(ctx, ORDERS_ADDRESS, encodeFunctionData({ abi: ORDERS_ABI, functionName: 'place', args: [o.tokenIn, o.tokenOut, o.fee, o.amountIn, o.minOut, o.tip, o.expiresAt] }))
}

export async function cancelOrder(ctx: TxCtx, id: bigint) {
  if (!ORDERS_ADDRESS) throw new Error('Orders are not live yet.')
  await ensureChain(ctx)
  return sendTx(ctx, ORDERS_ADDRESS, encodeFunctionData({ abi: ORDERS_ABI, functionName: 'cancel', args: [id] }))
}

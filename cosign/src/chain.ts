import { decodeErrorResult, decodeFunctionResult, encodeFunctionData, parseAbi, type Hex } from 'viem'
import { useEffect, useState } from 'react'

// What the server knows: contract addresses (once) and live prices (every 20 seconds).
export type Site = { chainId: number; desk: Hex; baskets: Record<string, Hex> }
export type LiveBasket = { price: number; holdings: { s: string; w: number }[]; changing: number | null }
export type Live = { at: number; prices: Record<string, number>; baskets: Record<string, LiveBasket> }

/** null while loading, false when buying isn't open. */
let site: Site | null | false = null
let live: Live | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())

async function getJson(url: string) {
  const r = await fetch(url)
  if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error('unavailable')
  return r.json()
}
const refresh = () => getJson('/api/prices').then((p) => { if (p.at) { live = p; notify() } }).catch(() => {})

getJson('/api/config')
  .then((c) => { site = c.desk ? c : false })
  .catch(() => { site = false })
  .then(() => {
    notify()
    if (!site) return
    void refresh()
    setInterval(() => { if (!document.hidden || !live) void refresh() }, 20_000)
  })

export const getSite = () => site || null
export const getLive = () => live
export function useSite() {
  const [, bump] = useState(0)
  useEffect(() => {
    const f = () => bump((n) => n + 1)
    listeners.add(f)
    f()
    return () => { listeners.delete(f) }
  }, [])
  return { site, live }
}

export const OFFLINE = 'We’re having trouble connecting. Please try again in a minute.'
export const MOVED = 'Prices moved, so your order didn’t go through. Please try again.'

/** An error from the chain, with the contract's revert data when there is any. */
export class RpcError extends Error {
  constructor(message: string, readonly data?: string) { super(message) }
}
/** An error whose message can be shown as it is. */
export class Notice extends Error {}

type Call = { method: string; params: unknown[] }
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function post(body: Call | Call[]) {
  for (let tries = 0; ; tries++) {
    const r = await fetch('/api/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .catch(() => { throw new RpcError(OFFLINE) })
    if (r.status === 429 && tries <= 3) { await sleep(1000); continue }
    if (!r.ok) throw new RpcError(OFFLINE)
    return r.json()
  }
}
export async function rpc(method: string, params: unknown[]) {
  const r = await post({ method, params })
  if (r.error) throw new RpcError(r.error.message ?? '', typeof r.error.data === 'string' ? r.error.data : r.error.data?.data)
  return r.result
}
/** Several reads in one request; a failed one comes back as null. */
export async function rpcAll(calls: Call[]): Promise<(Hex | null)[]> {
  const out: (Hex | null)[] = calls.map(() => null)
  for (const r of await post(calls)) out[r.id] = r.result ?? null
  return out
}

const ABI = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address,address) view returns (uint256)',
  'function approve(address,uint256) returns (bool)',
  'function tokens() view returns (address[])',
  'function needed(uint256) view returns (uint256[])',
  'function redeem(uint256,address,address[]) returns (uint256[])',
  'function owedList(address,address[]) view returns (uint256[])',
  'function collect(address,address) returns (uint256)',
  'function buy(address,uint256,address,uint256,bytes,bytes[],uint256) payable returns (uint256)',
  'function sell(address,uint256,address,uint256,bytes[],bytes,uint256) returns (uint256)',
  'error Late()',
  'error UnknownBasket()',
  'error TooExpensive()',
  'error TooBig()',
  'error WrongEth()',
  'error EthNotAccepted()',
  'error TooLittle(uint256 got)',
  'error SwapFailed(uint256 index, bytes reason)',
  'error StockMissing(address)',
  'error ERC20InsufficientBalance(address,uint256,uint256)',
])
type Fn = 'balanceOf' | 'allowance' | 'approve' | 'tokens' | 'needed' | 'redeem' | 'owedList' | 'collect' | 'buy' | 'sell'

export const encode = (functionName: Fn, args: readonly unknown[] = []): Hex =>
  encodeFunctionData({ abi: ABI, functionName, args } as Parameters<typeof encodeFunctionData>[0])
export const decode = <T,>(functionName: Fn, data: Hex) =>
  decodeFunctionResult({ abi: ABI, functionName, data } as Parameters<typeof decodeFunctionResult>[0]) as T
export const read = (to: string, fn: Fn, args: readonly unknown[] = []): Call =>
  ({ method: 'eth_call', params: [{ to, data: encode(fn, args) }, 'latest'] })

/** What to tell the person when an order fails. */
export function explain(e: unknown): string {
  if (e instanceof Notice) return e.message
  if ((e as { code?: number })?.code === 4001) return 'Order cancelled.'
  if (!(e instanceof RpcError)) return 'Something went wrong. Check your wallet to see if anything went through before trying again.'
  if (e.data) {
    try {
      const { errorName } = decodeErrorResult({ abi: ABI, data: e.data as Hex })
      if (errorName === 'TooBig') return 'That’s above the most one purchase can be. Try a smaller amount.'
      if (errorName === 'UnknownBasket' || errorName === 'StockMissing') return 'This basket isn’t open for buying right now.'
      if (errorName === 'EthNotAccepted') return 'Your wallet can’t receive ETH from this. Choose USDG instead.'
    } catch { /* not one of ours */ }
    return MOVED
  }
  if (/insufficient funds/i.test(e.message)) return 'You don’t have enough ETH for the network fee. Add a little ETH and try again.'
  return e.message === OFFLINE ? OFFLINE : MOVED
}

/** Waits until a transaction is in a block. */
export async function settled(hash: Hex): Promise<Hex> {
  for (let i = 0; i < 90; i++) {
    const r = await rpc('eth_getTransactionReceipt', [hash]).catch(() => null)
    if (r) {
      if (r.status !== '0x1') throw new Notice(MOVED)
      return hash
    }
    await sleep(i < 10 ? 700 : 2000)
  }
  throw new Notice('This is taking longer than usual. Check your wallet to see if it went through before trying again.')
}

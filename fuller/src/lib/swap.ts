// Swaps and bridges inside Xenetra, signed by the user's own wallet. Quotes come from LI.FI, which routes through the
// DEXs, market makers and bridges; every transaction goes to LI.FI's diamond contract, which has the same address on
// every chain used here. Before anything is signed the quote is checked against what was asked: chains, tokens, amount,
// sender, recipient, contract and the BNB/ETH sent with it.
import { encodeFunctionData, erc20Abi, getAddress, isAddressEqual, zeroAddress, type Address, type Hex } from 'viem'
import { USDT, type TxCtx } from './bsc'
import { chainOf, clientFor } from './chains'

export const LIFI_DIAMOND = '0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE' as Address
export const SLIPPAGE = 0.01

export type Side = { chainId: number; address: Address }
export type Quote = {
  tool: string; toolName: string; from: Side; to: Side; fromAmount: bigint; toAmount: bigint; toAmountMin: bigint
  fromUsd: number; toUsd: number; feeUsd: number; gasUsd: number; seconds: number
  tx: { to: Address; data: Hex; value: bigint; gas?: bigint; chainId: number }
  approval: Address
}

type Raw = {
  tool: string; toolDetails?: { name?: string }
  action: { fromChainId: number; toChainId: number; fromToken: { address: string }; toToken: { address: string }; fromAmount: string; fromAddress: string; toAddress?: string }
  estimate: { approvalAddress: string; toAmount: string; toAmountMin: string; fromAmountUSD?: string; toAmountUSD?: string; executionDuration?: number; feeCosts?: { amountUSD?: string; included?: boolean }[]; gasCosts?: { amountUSD?: string }[] }
  transactionRequest: { to: string; data: string; value?: string; chainId?: number; gasLimit?: string }
}

const sum = (xs?: { amountUSD?: string }[]) => (xs ?? []).reduce((a, x) => a + (+(x.amountUSD ?? 0) || 0), 0)
const native = (s: Side) => s.address === zeroAddress

export async function getQuote(from: Side, to: Side, amount: bigint, user: Address, signal?: AbortSignal): Promise<Quote> {
  const q = new URLSearchParams({ fromChain: String(from.chainId), toChain: String(to.chainId), fromToken: from.address, toToken: to.address, fromAmount: amount.toString(), fromAddress: user, toAddress: user, slippage: String(SLIPPAGE), integrator: 'xenetra' })
  const r = await fetch(`https://li.quest/v1/quote?${q}`, { signal })
  const d = (await r.json()) as Raw & { message?: string }
  if (!r.ok || !d.transactionRequest) throw new Error(/no available quotes|no route|not find/i.test(d.message ?? '') ? 'NO_ROUTE' : d.message || 'No quote right now.')
  const a = d.action, t = d.transactionRequest
  const value = BigInt(t.value ?? '0')
  const ok = a.fromChainId === from.chainId && a.toChainId === to.chainId && (t.chainId == null || t.chainId === from.chainId)
    && isAddressEqual(a.fromToken.address as Address, from.address) && isAddressEqual(a.toToken.address as Address, to.address)
    && BigInt(a.fromAmount) === amount && isAddressEqual(a.fromAddress as Address, user) && (!a.toAddress || isAddressEqual(a.toAddress as Address, user))
    && isAddressEqual(t.to as Address, LIFI_DIAMOND) && (native(from) || isAddressEqual(d.estimate.approvalAddress as Address, LIFI_DIAMOND))
    && value === (native(from) ? amount : 0n)
  if (!ok) throw new Error('The quote did not match what you asked for, so it was not used.')
  return {
    tool: d.tool, toolName: d.toolDetails?.name ?? d.tool, from, to,
    fromAmount: amount, toAmount: BigInt(d.estimate.toAmount), toAmountMin: BigInt(d.estimate.toAmountMin),
    fromUsd: +(d.estimate.fromAmountUSD ?? 0), toUsd: +(d.estimate.toAmountUSD ?? 0), feeUsd: sum(d.estimate.feeCosts), gasUsd: sum(d.estimate.gasCosts), seconds: d.estimate.executionDuration ?? 0,
    tx: { to: getAddress(t.to), data: t.data as Hex, value, gas: t.gasLimit ? BigInt(t.gasLimit) : undefined, chainId: from.chainId },
    approval: getAddress(d.estimate.approvalAddress),
  }
}

export const balanceOf = (s: Side, user: Address) => native(s)
  ? clientFor(s.chainId).getBalance({ address: user })
  : clientFor(s.chainId).readContract({ address: s.address, abi: erc20Abi, functionName: 'balanceOf', args: [user] })

// Puts the wallet on the chain the transaction is for, and checks it really is there before anything is sent.
export async function ensureChain(ctx: TxCtx, id: number) {
  const c = chainOf(id)
  if ((await ctx.walletClient.getChainId()) !== id) {
    ctx.onPhase('switching')
    await ctx.switchChain(id, { name: c.name, rpcUrls: c.rpc, nativeCurrency: { name: c.native, symbol: c.native, decimals: 18 }, blockExplorerUrls: [c.explorer] })
  }
  if ((await ctx.walletClient.getChainId()) !== id) throw new Error(`Switch your wallet to ${c.name} and try again.`)
}

export type Result = { hash: Hex; received?: bigint; destHash?: string; status: 'done' | 'partial' | 'refunded' }
type Status = { status: 'NOT_FOUND' | 'INVALID' | 'PENDING' | 'DONE' | 'FAILED'; substatus?: string; receiving?: { amount?: string; txHash?: string } }

// Approves exactly the amount (never unlimited), sends the swap, and for a bridge waits until the funds arrive.
export async function runSwap(ctx: TxCtx, q: Quote): Promise<Result> {
  const onPhase = ctx.onPhase
  await ensureChain(ctx, q.from.chainId)
  const c = clientFor(q.from.chainId), user = ctx.account.address
  if ((await balanceOf(q.from, user)) < q.fromAmount) throw new Error('Your wallet does not hold that much.')
  if (!native(q.from)) {
    const allowance = await c.readContract({ address: q.from.address, abi: erc20Abi, functionName: 'allowance', args: [user, q.approval] })
    if (allowance < q.fromAmount) {
      // USDT on Ethereum refuses to change a non-zero allowance, so it is reset first.
      if (allowance > 0n && q.from.chainId === 1) await approve(ctx, q, 0n)
      await approve(ctx, q, q.fromAmount)
    }
  }
  const sameChain = q.from.chainId === q.to.chainId
  const before = sameChain && !native(q.to) ? await balanceOf(q.to, user) : 0n
  onPhase('confirming')
  const hash = await ctx.walletClient.sendTransaction({ account: user, chain: null, to: q.tx.to, data: q.tx.data, value: q.tx.value, gas: q.tx.gas })
  onPhase('pending')
  const r = await c.waitForTransactionReceipt({ hash, timeout: 300_000 })
  if (r.status !== 'success') throw new Error('The transaction failed onchain, usually because the price moved. Nothing was swapped; only gas was spent.')
  if (sameChain) {
    const got = native(q.to) ? 0n : (await balanceOf(q.to, user)) - before
    onPhase('done')
    return { hash, received: got > 0n ? got : undefined, status: 'done' }
  }
  onPhase('bridging')
  const until = Date.now() + 60 * 60_000
  while (Date.now() < until) {
    await new Promise((f) => setTimeout(f, 6000))
    try {
      const s = (await (await fetch(`https://li.quest/v1/status?txHash=${hash}&fromChain=${q.from.chainId}&toChain=${q.to.chainId}&bridge=${q.tool}`)).json()) as Status
      if (s.status === 'DONE') {
        onPhase('done')
        return { hash, received: s.receiving?.amount ? BigInt(s.receiving.amount) : undefined, destHash: s.receiving?.txHash, status: s.substatus === 'PARTIAL' ? 'partial' : s.substatus === 'REFUNDED' ? 'refunded' : 'done' }
      }
      if (s.status === 'FAILED') throw new Error('BRIDGE_FAILED')
    } catch (e) { if (e instanceof Error && e.message === 'BRIDGE_FAILED') throw e }
  }
  throw new Error('BRIDGE_SLOW')
}

async function approve(ctx: TxCtx, q: Quote, amount: bigint) {
  ctx.onPhase('approving')
  const user = ctx.account.address
  const hash = await ctx.walletClient.sendTransaction({ account: user, chain: null, to: q.from.address, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [q.approval, amount] }) })
  const r = await clientFor(q.from.chainId).waitForTransactionReceipt({ hash, timeout: 300_000 })
  if (r.status !== 'success') throw new Error('The approval failed onchain. Nothing was swapped.')
}

export const scanUrl = (hash: string) => `https://scan.li.fi/tx/${hash}`
export { USDT }

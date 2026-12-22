// Swaps between USDT and a share token, inside Fuller, signed by the user's own wallet. Quotes come from LI.FI, which
// routes through the DEXs and market makers on BNB Chain; every transaction goes to LI.FI's audited diamond contract.
// Before anything is signed the quote is checked against what was asked: chain, tokens, amount, sender, contract.
import { encodeFunctionData, erc20Abi, getAddress, isAddressEqual, type Address, type Hex } from 'viem'
import { bscClient, ensureBsc, USDT, type TxCtx } from './bsc'

export const LIFI_DIAMOND = '0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE' as Address
export const SLIPPAGE = 0.01

export type Quote = {
  tool: string; toolName: string
  fromToken: Address; toToken: Address; fromAmount: bigint; toAmount: bigint; toAmountMin: bigint
  fromUsd: number; toUsd: number; feeUsd: number; gasUsd: number
  tx: { to: Address; data: Hex; value: bigint; gas?: bigint }
  approval: Address
}

type Raw = {
  tool: string; toolDetails?: { name?: string }
  action: { fromChainId: number; toChainId: number; fromToken: { address: string }; toToken: { address: string }; fromAmount: string; fromAddress: string; toAddress?: string }
  estimate: { approvalAddress: string; toAmount: string; toAmountMin: string; fromAmountUSD?: string; toAmountUSD?: string; feeCosts?: { amountUSD?: string }[]; gasCosts?: { amountUSD?: string }[] }
  transactionRequest: { to: string; data: string; value?: string; chainId?: number; gasLimit?: string }
}

const sum = (xs?: { amountUSD?: string }[]) => (xs ?? []).reduce((a, x) => a + (+(x.amountUSD ?? 0) || 0), 0)

export async function getQuote(from: Address, to: Address, amount: bigint, user: Address, signal?: AbortSignal): Promise<Quote> {
  const q = new URLSearchParams({ fromChain: '56', toChain: '56', fromToken: from, toToken: to, fromAmount: amount.toString(), fromAddress: user, slippage: String(SLIPPAGE), integrator: 'fuller' })
  const r = await fetch(`https://li.quest/v1/quote?${q}`, { signal })
  const d = (await r.json()) as Raw & { message?: string }
  if (!r.ok || !d.transactionRequest) throw new Error(d.message?.includes('No available quotes') ? 'NO_ROUTE' : d.message || 'No quote right now.')
  const a = d.action, t = d.transactionRequest
  // The quote must be exactly the swap asked for, on BNB Chain, from this wallet, through LI.FI's own contract.
  const ok = a.fromChainId === 56 && a.toChainId === 56 && (t.chainId == null || t.chainId === 56)
    && isAddressEqual(a.fromToken.address as Address, from) && isAddressEqual(a.toToken.address as Address, to)
    && BigInt(a.fromAmount) === amount && isAddressEqual(a.fromAddress as Address, user) && (!a.toAddress || isAddressEqual(a.toAddress as Address, user))
    && isAddressEqual(t.to as Address, LIFI_DIAMOND) && isAddressEqual(d.estimate.approvalAddress as Address, LIFI_DIAMOND)
    && BigInt(t.value ?? '0') === 0n
  if (!ok) throw new Error('The quote did not match the swap you asked for, so it was not used.')
  return {
    tool: d.tool, toolName: d.toolDetails?.name ?? d.tool,
    fromToken: from, toToken: to, fromAmount: amount, toAmount: BigInt(d.estimate.toAmount), toAmountMin: BigInt(d.estimate.toAmountMin),
    fromUsd: +(d.estimate.fromAmountUSD ?? 0), toUsd: +(d.estimate.toAmountUSD ?? 0), feeUsd: sum(d.estimate.feeCosts), gasUsd: sum(d.estimate.gasCosts),
    tx: { to: getAddress(t.to), data: t.data as Hex, value: 0n, gas: t.gasLimit ? BigInt(t.gasLimit) : undefined },
    approval: getAddress(d.estimate.approvalAddress),
  }
}

export const balanceOf = (token: Address, user: Address) => bscClient().readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [user] })

// Approves exactly the amount being swapped (never unlimited), then sends the swap and waits for BNB Chain to confirm it.
export async function runSwap(ctx: TxCtx, q: Quote) {
  await ensureBsc(ctx)
  const c = bscClient(), user = ctx.account.address
  if ((await balanceOf(q.fromToken, user)) < q.fromAmount) throw new Error('Your wallet does not hold that much.')
  const allowance = await c.readContract({ address: q.fromToken, abi: erc20Abi, functionName: 'allowance', args: [user, q.approval] })
  if (allowance < q.fromAmount) {
    ctx.onPhase('approving')
    const hash = await ctx.walletClient.sendTransaction({ account: user, chain: null, to: q.fromToken, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [q.approval, q.fromAmount] }) })
    const r = await c.waitForTransactionReceipt({ hash, timeout: 180_000 })
    if (r.status !== 'success') throw new Error('The approval failed onchain. Nothing was swapped.')
  }
  const before = await balanceOf(q.toToken, user)
  ctx.onPhase('confirming')
  const hash = await ctx.walletClient.sendTransaction({ account: user, chain: null, to: q.tx.to, data: q.tx.data, value: 0n, gas: q.tx.gas })
  ctx.onPhase('pending')
  const r = await c.waitForTransactionReceipt({ hash, timeout: 180_000 })
  if (r.status !== 'success') throw new Error('The swap failed onchain, usually because the price moved. Nothing was swapped; only gas was spent.')
  const received = (await balanceOf(q.toToken, user)) - before
  ctx.onPhase('done')
  return { hash, received: received > 0n ? received : q.toAmount }
}

export { USDT }

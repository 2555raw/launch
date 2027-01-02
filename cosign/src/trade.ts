import type { Hex } from 'viem'
import { decode, encode, getLive, getSite, MOVED, Notice, OFFLINE, read, rpc, rpcAll, RpcError, sleep } from './chain'
import { TOKENS } from './data'
import { units } from './format'
import type { Tx, Wallet } from './wallet'

export type Say = (message: string) => void
export type Coin = 'ETH' | 'USDG'
export type Balances = { usdg: bigint; eth: bigint; shares: Record<string, bigint> }
export type Payment = { address: Hex; symbol: Coin; decimals: number; balance: bigint }

const USDG: Hex = '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168'
/** How the contract names ETH, and how the swap service does. */
const ETH: Hex = '0x0000000000000000000000000000000000000000'
const KYBER_ETH: Hex = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE'
const KYBER_ROUTER = '0x6131b5fae19ea4f9d964eac0408e4408b66337b5'
const ONE = 10n ** 18n
/** Allowed slippage in 1/100 of a percent: per swap, on stock amounts, and on the ETH to USDG leg. */
const SLIP = { swap: 100, stocks: 50, cash: 30 }
/** An order must be worth at least this much of what it costs. */
const FAIR = 0.95
const UNFAIR = 'We couldn’t get you a fair price, so your order didn’t go through. Try a different amount, or try again later.'
const NO_PRICES = 'Live prices aren’t ready yet. Try again in a minute.'

const less = (n: bigint, bps: number) => (n * BigInt(10_000 - bps)) / 10_000n
const symbolOf: Record<string, string> = Object.fromEntries(Object.entries(TOKENS).map(([s, t]) => [t.address.toLowerCase(), s]))
const priceOf = (address: string) => getLive()?.prices[symbolOf[address.toLowerCase()]]
const deadline = () => BigInt(Math.floor(Date.now() / 1000) + 900)
const basketAddress = (id: string) => {
  const a = getSite()?.baskets[id]
  if (!a) throw new Notice('This basket isn’t open for buying yet.')
  return a
}

export const payment = (coin: Coin, own: Balances): Payment =>
  coin === 'ETH'
    ? { address: ETH, symbol: 'ETH', decimals: 18, balance: own.eth }
    : { address: USDG, symbol: 'USDG', decimals: 6, balance: own.usdg }

// The swap service allows about 18 requests every 10 seconds.
let pausedUntil = 0
const recent: number[] = []
async function turn() {
  for (;;) {
    const now = Date.now()
    while (recent.length && now - recent[0] > 10_200) recent.shift()
    const wait = Math.max(pausedUntil - now, recent.length >= 18 ? recent[0] + 10_200 - now : 0)
    if (wait <= 0) { recent.push(now); return }
    await sleep(wait + 20)
  }
}

type Quote = { out: bigint; data: Hex }
async function quote(from: Hex, to: Hex, amount: bigint, again = false): Promise<Quote> {
  const direct = again || (from === USDG && amount < 8_000_000n)
  for (let tries = 0; tries < 6; tries++) {
    await turn()
    let r: Response
    try {
      r = await fetch(
        `https://aggregator-api.kyberswap.com/robinhood/route/encode?tokenIn=${from}&tokenOut=${to}&amountIn=${amount}&to=${getSite()!.desk}&slippageTolerance=${SLIP.swap}&excludeRFQSources=true${direct && tries < 3 ? '&onlyDirectPools=true' : ''}`,
        { headers: { 'x-client-id': 'cosign' }, signal: AbortSignal.timeout(10_000) },
      )
    } catch {
      pausedUntil = Math.max(pausedUntil, Date.now() + 2500)
      continue
    }
    if (r.status === 429) {
      const wait = Number(r.headers.get('x-ratelimit-reset-after') ?? r.headers.get('retry-after')) || 4
      pausedUntil = Math.max(pausedUntil, Date.now() + 1000 * Math.min(10, wait))
      continue
    }
    const q = r.ok ? await r.json().catch(() => null) : null
    if (q?.encodedSwapData && Number(q.outputAmount) > 0) {
      if (String(q.routerAddress).toLowerCase() !== KYBER_ROUTER) throw new Notice('The price service sent something unexpected, so nothing was sent. Try again later.')
      return { out: BigInt(q.outputAmount), data: q.encodedSwapData }
    }
    await sleep(700)
  }
  throw new Notice('Live prices aren’t available right now. Please try again in a minute.')
}

function quotes(list: { from: Hex; to: Hex; amount: bigint }[], say: Say, again: boolean) {
  let done = 0
  say('Getting live prices')
  return Promise.all(list.map(async (x) => {
    const q = await quote(x.from, x.to, x.amount, again)
    say(`Getting live prices, ${++done} of ${list.length}`)
    return q
  }))
}

export async function balances(owner: Hex): Promise<Balances> {
  const list = Object.entries(getSite()!.baskets)
  const r = await rpcAll([
    read(USDG, 'balanceOf', [owner]),
    { method: 'eth_getBalance', params: [owner, 'latest'] },
    ...list.map(([, a]) => read(a, 'balanceOf', [owner])),
  ])
  if (r.some((x) => x === null)) throw new RpcError(OFFLINE)
  return { usdg: BigInt(r[0]!), eth: BigInt(r[1]!), shares: Object.fromEntries(list.map(([id], i) => [id, BigInt(r[i + 2]!)])) }
}

async function settled(hash: Hex): Promise<Hex> {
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

async function allow(w: Wallet, token: Hex, label: string, amount: bigint, say: Say) {
  const { desk } = getSite()!
  const [now] = await rpcAll([read(token, 'allowance', [w.address, desk])])
  if (now && BigInt(now) >= amount) return
  say(`First, approve ${label} in your wallet`)
  await settled(await w.send({ from: w.address!, to: token, data: encode('approve', [desk, amount]) }))
}

/** Builds the order, checks that it would succeed and sends it. A failed check gets one retry with simpler routes. */
async function order(w: Wallet, build: (again: boolean) => Promise<{ data: Hex; value?: bigint }>, say: Say): Promise<Hex> {
  for (let again = false; ; again = true) {
    const { data, value } = await build(again)
    const tx: Tx = { from: w.address!, to: getSite()!.desk, data, ...(value ? { value: '0x' + value.toString(16) } : {}) }
    say('Almost ready')
    let gas: number
    try {
      gas = Number(await rpc('eth_estimateGas', [tx]))
    } catch (e) {
      if (again || !(e instanceof RpcError) || !e.data) throw e
      continue
    }
    say('Confirm in your wallet')
    const hash = await w.send({ ...tx, gas: '0x' + Math.ceil(gas * 1.5).toString(16) })
    say('Finishing up')
    return settled(hash)
  }
}

/** The basket's stocks and how much of each one share needs. */
async function recipe(basket: Hex) {
  const [list, need] = await rpcAll([read(basket, 'tokens'), read(basket, 'needed', [ONE])])
  if (!list || !need) throw new RpcError(OFFLINE)
  return { list: decode<Hex[]>('tokens', list), need: decode<bigint[]>('needed', need) }
}

/** Splits USDG across the stocks so that each one buys the same number of shares. */
async function plan(list: Hex[], need: bigint[], cash: bigint, say: Say, again: boolean) {
  const worth = list.map((a, i) => (Number(need[i]) / 1e18) * (priceOf(a) ?? 0))
  if (worth.some((v) => !v)) throw new Notice(NO_PRICES)
  const split = (parts: number[]) => {
    const sum = parts.reduce((a, b) => a + b, 0)
    return parts.map((p) => BigInt(Math.floor(((Number(cash) * p) / sum) * 0.99999)))
  }
  const spend = split(worth)
  const got = await quotes(spend.map((amount, i) => ({ from: USDG, to: list[i], amount })), say, again)

  // Quote again the ones whose real price was more than 0.3% (and 25 cents) off.
  const better = split(spend.map((s, i) => (Number(s) * Number(need[i])) / Number(got[i].out)))
  const off = better.map((_, i) => i).filter((i) => {
    const diff = Math.abs(Number(better[i]) - Number(spend[i]))
    return diff > 250_000 && diff / Number(spend[i]) > 0.003
  })
  if (off.length) {
    const fixed = spend.reduce((a, s, i) => (off.includes(i) ? a : a + s), 0n)
    const left = Number(cash - fixed)
    const wanted = off.reduce((a, i) => a + Number(better[i]), 0)
    const scale = Math.min(1, left / wanted)
    const amounts = off.map((i) => BigInt(Math.floor(Number(better[i]) * scale * 0.99999)))
    const redo = await quotes(off.map((i, k) => ({ from: USDG, to: list[i], amount: amounts[k] })), say, again)
    off.forEach((i, k) => { spend[i] = amounts[k]; got[i] = redo[k] })
  }

  const shares = got
    .map((q, i) => (q.out * BigInt(10_000 - SLIP.stocks) * ONE) / (10_000n * need[i]))
    .reduce((a, b) => (b < a ? b : a))
  if ((Number(shares) / 1e18) * worth.reduce((a, b) => a + b, 0) < (Number(cash) / 1e6) * FAIR) throw new Notice(UNFAIR)
  const spare =
    got.reduce((a, q, i) => a + (Number(q.out) / Number(need[i]) - Number(shares) / 1e18) * worth[i], 0) +
    Number(cash - spend.reduce((a, b) => a + b, 0n)) / 1e6
  return { shares, spare, swaps: got.map((q) => q.data) }
}

export async function buy(w: Wallet, id: string, dollars: number, pay: Payment, say: Say) {
  const basket = basketAddress(id)
  const withEth = pay.address === ETH
  const { list, need } = await recipe(basket)
  const target = BigInt(Math.round(dollars * 1e6))
  let amount = target
  if (withEth) {
    const eth = getLive()?.prices.ETH
    if (!eth) throw new Notice(NO_PRICES)
    amount = BigInt(Math.ceil((dollars / eth) * 1e9)) * 10n ** 9n
  }
  if (amount > pay.balance) throw new Notice(`This needs ${units(amount, pay.decimals)} ${pay.symbol} and you have ${units(pay.balance, pay.decimals)}.`)
  if (!withEth) await allow(w, pay.address, pay.symbol, amount, say)
  let shares = 0n
  let paid = dollars
  const hash = await order(w, async (again) => {
    let cash = target
    let ethSwap: Hex = '0x'
    let change = 0
    if (withEth) {
      const q = await quote(KYBER_ETH, USDG, amount, again)
      ethSwap = q.data
      cash = less(q.out, SLIP.cash)
      if (cash > target) cash = target
      change = Math.max(0, Number(q.out - cash) / 1e6)
    }
    // The contract keeps a 0.5% fee on top of what goes into stocks.
    const p = await plan(list, need, (cash * 10_000n) / 10_050n, say, again)
    shares = p.shares
    paid = dollars - change - p.spare
    return { data: encode('buy', [basket, shares, pay.address, amount, ethSwap, p.swaps, deadline()]), value: withEth ? amount : undefined }
  }, say)
  return { hash, shares, paid }
}

const redeemTx = (w: Wallet, basket: Hex, shares: bigint, skip: Hex[]): Tx =>
  ({ from: w.address!, to: basket, data: encode('redeem', [shares, w.address, skip]) })

/** Whether taking the stocks out would work, leaving the ones in `skip` behind. */
async function canRedeem(w: Wallet, basket: Hex, shares: bigint, skip: Hex[]) {
  try {
    await rpc('eth_estimateGas', [redeemTx(w, basket, shares, skip)])
    return true
  } catch (e) {
    if (e instanceof RpcError && e.message !== OFFLINE) return false
    throw e
  }
}

export async function sell(w: Wallet, id: string, shares: bigint, coin: Coin, say: Say) {
  const basket = basketAddress(id)
  const { list, need } = await recipe(basket)
  if (!(await canRedeem(w, basket, shares, [])) && (await canRedeem(w, basket, shares, list)))
    throw new Notice('One of these stocks is paused right now, so the basket can’t be sold. You can wait, or take the stocks instead.')
  await allow(w, basket, 'the sale', shares, say)
  return order(w, async (again) => {
    const parts = list.map((from, i) => ({ from, to: USDG, amount: (need[i] * shares) / ONE })).filter((p) => p.amount > 0n)
    const got = await quotes(parts, say, again)
    const cash = got.reduce((a, q) => a + q.out, 0n)
    const worth = parts.reduce((a, p) => a + (Number(p.amount) / 1e18) * (priceOf(p.from) ?? NaN), 0)
    if (!Number.isFinite(worth)) throw new Notice(NO_PRICES)
    if (Number(cash) / 1e6 < worth * FAIR) throw new Notice(UNFAIR)
    const least = less(cash, SLIP.swap)
    const swaps = got.map((q) => q.data)
    if (coin === 'USDG') return { data: encode('sell', [basket, shares, USDG, least, swaps, '0x', deadline()]) }
    const eth = await quote(USDG, KYBER_ETH, least, again)
    return { data: encode('sell', [basket, shares, ETH, less(eth.out, SLIP.swap), swaps, eth.data, deadline()]) }
  }, say)
}

/** Hands over the stocks themselves. Any that are paused stay set aside; their symbols are returned. */
export async function takeStocks(w: Wallet, id: string, shares: bigint, say: Say): Promise<string[]> {
  const basket = basketAddress(id)
  const works = (skip: Hex[]) => canRedeem(w, basket, shares, skip)
  say('Getting ready')
  let skip: Hex[] = []
  if (!(await works([]))) {
    const { list } = await recipe(basket)
    if (!(await works(list))) throw new Notice(MOVED)
    const ok = await Promise.all(list.map((a) => works(list.filter((b) => b !== a))))
    skip = list.filter((_, i) => !ok[i])
  }
  say('Confirm in your wallet')
  const hash = await w.send(redeemTx(w, basket, shares, skip))
  say('Finishing up')
  await settled(hash)
  return skip.map((a) => symbolOf[a.toLowerCase()] ?? a)
}

export type Owed = { id: string; s: string; amount: bigint }
/** Stocks set aside for this wallet because they were paused when it left a basket. */
export async function owed(owner: Hex): Promise<Owed[]> {
  const list = Object.entries(getSite()!.baskets)
  const symbols = Object.keys(TOKENS)
  const addresses = symbols.map((s) => TOKENS[s].address)
  const r = await rpcAll(list.map(([, a]) => read(a, 'owedList', [owner, addresses])))
  return list.flatMap(([id], i) => {
    const data = r[i]
    return data && data !== '0x'
      ? decode<bigint[]>('owedList', data).flatMap((amount, k) => (amount ? [{ id, s: symbols[k], amount }] : []))
      : []
  })
}

export async function collect(w: Wallet, id: string, symbol: string, say: Say) {
  const tx: Tx = { from: w.address!, to: basketAddress(id), data: encode('collect', [TOKENS[symbol].address, w.address]) }
  try {
    await rpc('eth_estimateGas', [tx])
  } catch (e) {
    throw e instanceof RpcError && e.message !== OFFLINE
      ? new Notice(`${TOKENS[symbol].name} is still paused. It’s safe, and you can collect it later.`)
      : e
  }
  say('Confirm in your wallet')
  const hash = await w.send(tx)
  say('Finishing up')
  return settled(hash)
}

// What was paid for each basket, kept in this browser. It only holds while the share count still matches.
type Paid = Record<string, { shares: string; paid: number }>
const paidKey = (owner: string) => `cosign:${getSite()!.desk}:${owner}`.toLowerCase()
function loadPaid(owner: string): Paid {
  try { return JSON.parse(localStorage.getItem(paidKey(owner)) ?? '{}') } catch { return {} }
}
function savePaid(owner: string, p: Paid) {
  try { localStorage.setItem(paidKey(owner), JSON.stringify(p)) } catch { /* private mode */ }
}
export function noteBuy(owner: string, id: string, before: bigint, added: bigint, cost: number) {
  const all = loadPaid(owner)
  const old = all[id]
  if (before > 0n && (!old || BigInt(old.shares) !== before)) delete all[id]
  else all[id] = { shares: String(before + added), paid: (before > 0n ? old.paid : 0) + cost }
  savePaid(owner, all)
}
export function noteSale(owner: string, id: string, before: bigint, sold: bigint) {
  const all = loadPaid(owner)
  const old = all[id]
  if (!old || BigInt(old.shares) !== before || sold >= before) delete all[id]
  else all[id] = { shares: String(before - sold), paid: (old.paid * Number(before - sold)) / Number(before) }
  savePaid(owner, all)
}
export function paidFor(owner: string, id: string, shares: bigint) {
  const old = loadPaid(owner)[id]
  return old && BigInt(old.shares) === shares ? old.paid : null
}

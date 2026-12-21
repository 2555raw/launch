// Long and short on stocks through Aster's order book (asterdex.com), funded with USDT on BNB Chain.
// The browser talks to Aster directly: market data is public, and orders are signed by a trading key made
// here. The user's wallet authorises that key once (EIP-712, no gas) for perp trading only: it can never
// withdraw. The key is sealed on this device (secureStore) and expires after thirty days.
import { useQuery } from '@tanstack/react-query'
import { encodeFunctionData, erc20Abi, parseAbi, type Address, type Hex, type WalletClient } from 'viem'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { ASTER_VAULT as VAULT } from '../../scripts/perps-addresses.mjs'
import { pub } from './base'
import { BSC_INDEX } from './indexChains'
import { clientFor, ensureChainOn, type TxCtx } from './pools'
import { getSecure, setSecure } from './secureStore'

const API = (import.meta.env.VITE_ASTER_API as string | undefined) || 'https://fapi.asterdex.com'
const BAPI = 'https://www.asterdex.com/bapi/futures/v1'
export const ASTER_VAULT = VAULT as Address
export const ASTER_USDT = BSC_INDEX.quote.address
const TRADE_CHAIN = 1666 // Aster's own EIP-712 domain for orders; approvals are signed on BNB Chain (56)

export type Region = 'cn' | 'us'
export type PerpMarket = { symbol: string; ticker: string; name: string; zh: string; region: Region; logo: string }
const mk = (region: Region, rows: [string, string, string, string?][]): PerpMarket[] =>
  rows.map(([base, name, zh, ticker]) => ({ symbol: `${base}USDT`, ticker: ticker ?? base, name, zh, region, logo: pub(`/logos/perps/${base}.webp`) }))

export const PERP_MARKETS: PerpMarket[] = [
  ...mk('cn', [
    ['BABA', 'Alibaba', '阿里巴巴'], ['TENCENT', 'Tencent', '腾讯'], ['XIAOMI', 'Xiaomi', '小米'], ['POPMART', 'Pop Mart', '泡泡玛特'],
    ['MINIMAX', 'MiniMax', 'MiniMax'], ['ZHIPU', 'Zhipu (Z.ai)', '智谱'], ['FUTU', 'Futu', '富途'],
  ]),
  ...mk('us', [
    ['TSLA', 'Tesla', '特斯拉'], ['NVDA', 'NVIDIA', '英伟达'], ['AAPL', 'Apple', '苹果'], ['AMZN', 'Amazon', '亚马逊'], ['META', 'Meta', 'Meta'],
    ['MSFT', 'Microsoft', '微软'], ['GOOGL', 'Alphabet', '谷歌'], ['AMD', 'AMD', 'AMD'], ['PLTR', 'Palantir', 'Palantir'], ['NFLX', 'Netflix', '奈飞'],
    ['COIN', 'Coinbase', 'Coinbase'], ['HOOD', 'Robinhood', 'Robinhood'], ['MSTR', 'Strategy', 'Strategy'], ['CRCL', 'Circle', 'Circle'], ['AVGO', 'Broadcom', '博通'],
    ['INTC', 'Intel', '英特尔'], ['MU', 'Micron', '美光'], ['ORCL', 'Oracle', '甲骨文'], ['UBER', 'Uber', '优步'], ['JPM', 'JPMorgan', '摩根大通'],
    ['DIS', 'Disney', '迪士尼'], ['GME', 'GameStop', '游戏驿站'], ['RKLB', 'Rocket Lab', 'Rocket Lab'],
  ]),
]
export const marketOf = (s?: string) => PERP_MARKETS.find((m) => m.symbol === s?.toUpperCase() || m.ticker === s?.toUpperCase())

// ---------- public market data ----------

async function get<T>(path: string): Promise<T> {
  const r = await fetch(API + path)
  if (!r.ok) throw new Error(`Aster ${r.status}`)
  return (await r.json()) as T
}

export type PerpStat = { mark: number; index: number; funding: number; nextFunding: number; time: number; change?: number; volume?: number }
export function usePerpStats() {
  return useQuery({
    queryKey: ['perp-stats'],
    refetchInterval: 6000,
    staleTime: 4000,
    retry: 1,
    queryFn: async () => {
      const [prem, tick] = await Promise.all([
        get<{ symbol: string; markPrice: string; indexPrice: string; lastFundingRate: string; nextFundingTime: number; time: number }[]>('/fapi/v1/premiumIndex'),
        get<{ symbol: string; priceChangePercent: string; quoteVolume: string }[]>('/fapi/v1/ticker/24hr'),
      ])
      const want = new Set(PERP_MARKETS.map((m) => m.symbol))
      const out: Record<string, PerpStat> = {}
      for (const p of prem) if (want.has(p.symbol)) out[p.symbol] = { mark: +p.markPrice, index: +p.indexPrice, funding: +p.lastFundingRate, nextFunding: p.nextFundingTime, time: p.time }
      for (const x of tick) if (out[x.symbol]) Object.assign(out[x.symbol], { change: +x.priceChangePercent, volume: +x.quoteVolume })
      return out
    },
  })
}

type RawFilter = { filterType: string; tickSize?: string; stepSize?: string; minQty?: string; maxQty?: string; notional?: string; multiplierUp?: string; multiplierDown?: string }
export type Rules = { tick: string; step: string; minQty: number; maxQty: number; minNotional: number; up: number; down: number; trading: boolean }
let rules: Promise<Record<string, Rules>> | null = null
const loadRules = () => (rules ??= get<{ symbols: { symbol: string; status: string; filters: RawFilter[] }[] }>('/fapi/v1/exchangeInfo').then((d) => {
  const out: Record<string, Rules> = {}
  for (const s of d.symbols) {
    const f = (k: string) => s.filters.find((x) => x.filterType === k)
    const lot = f('LOT_SIZE'), pct = f('PERCENT_PRICE')
    out[s.symbol] = { tick: f('PRICE_FILTER')?.tickSize ?? '0.01', step: lot?.stepSize ?? '0.01', minQty: +(lot?.minQty ?? 0), maxQty: +(lot?.maxQty ?? 1e12), minNotional: +(f('MIN_NOTIONAL')?.notional ?? 5), up: +(pct?.multiplierUp ?? 1.02), down: +(pct?.multiplierDown ?? 0.98), trading: s.status === 'TRADING' }
  }
  return out
}).catch((e) => { rules = null; throw e }))
export const useRules = (symbol: string) => useQuery({ queryKey: ['perp-rules', symbol], queryFn: async () => (await loadRules())[symbol] ?? null, staleTime: 3600_000, retry: 1 })

export type Bracket = { floor: number; cap: number; mmr: number; maxLev: number }
export const useBrackets = (symbol: string) => useQuery({
  queryKey: ['perp-brackets', symbol], staleTime: 3600_000, retry: 1,
  queryFn: async () => {
    const r = await fetch(`${BAPI}/friendly/future/common/brackets`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ symbol }) })
    const j = (await r.json()) as { data?: { brackets: { symbol: string; riskBrackets: { bracketNotionalFloor: number; bracketNotionalCap: number; bracketMaintenanceMarginRate: number; maxOpenPosLeverage: number }[] }[] } }
    const b = j.data?.brackets.find((x) => x.symbol === symbol)?.riskBrackets
    if (!b?.length) throw new Error('no brackets')
    return b.map((x): Bracket => ({ floor: x.bracketNotionalFloor, cap: x.bracketNotionalCap, mmr: x.bracketMaintenanceMarginRate, maxLev: x.maxOpenPosLeverage }))
  },
})

export type Book = { bids: [number, number][]; asks: [number, number][] }
export const useBook = (symbol: string) => useQuery({
  queryKey: ['perp-book', symbol], refetchInterval: 4000, staleTime: 2000, retry: 1,
  queryFn: async (): Promise<Book> => {
    const d = await get<{ bids: [string, string][]; asks: [string, string][] }>(`/fapi/v1/depth?symbol=${symbol}&limit=50`)
    const n = (r: [string, string][]) => r.map(([p, q]) => [+p, +q] as [number, number])
    return { bids: n(d.bids), asks: n(d.asks) }
  },
})

export const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d', '1w'] as const
export type Interval = (typeof INTERVALS)[number]
// Mark-price candles: these books trade thinly, so last-trade candles are mostly flat lines.
export const usePerpCandles = (symbol: string, interval: Interval) => useQuery({
  queryKey: ['perp-candles', symbol, interval], refetchInterval: 15_000, staleTime: 10_000, retry: 1,
  queryFn: async () => (await get<(string | number)[][]>(`/fapi/v1/markPriceKlines?symbol=${symbol}&interval=${interval}&limit=500`)).map((k) => ({ time: Math.floor(+k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4] })),
})

// ---------- arithmetic ----------

const decimals = (step: string) => { const s = step.replace(/0+$/, ''); return s.includes('.') ? s.split('.')[1].length : 0 }
// Down to a multiple of the step, as the exchange requires, without floating-point dust.
export function floorTo(v: number, step: string) {
  const d = decimals(step), n = Math.floor(v / +step + 1e-9) * +step
  return n.toFixed(d)
}
// What the book would fill for a quantity: the average price, and whether it is deep enough down to the limit.
export function walkBook(levels: [number, number][], qty: number, limit: number, buy: boolean) {
  let left = qty, cost = 0
  for (const [p, q] of levels) {
    if (buy ? p > limit : p < limit) break
    const take = Math.min(left, q)
    cost += take * p
    left -= take
    if (left <= 1e-12) break
  }
  const filled = qty - Math.max(0, left)
  return { avg: filled > 0 ? cost / filled : undefined, filled, complete: left <= 1e-9 }
}
// Liquidation price of an isolated position in the first bracket, before fees and funding.
export function liqPrice(entry: number, lev: number, mmr: number, long: boolean) {
  const p = long ? (entry * (1 - 1 / lev)) / (1 - mmr) : (entry * (1 + 1 / lev)) / (1 + mmr)
  return p > 0 ? p : undefined
}

// ---------- trading key ----------

const domain = (chainId: number) => ({ name: 'AsterSignTransaction', version: '1', chainId, verifyingContract: '0x0000000000000000000000000000000000000000' as Address })
const MSG = { Message: [{ name: 'msg', type: 'string' }] } as const
let last = 0
const nonce = () => String((last = Math.max(last + 1, Date.now() * 1000)))

export type TradingKey = { key: Hex; address: Address; expires: number }
const slot = (user: Address) => `aster-key-${user.toLowerCase()}`
export function tradingKey(user?: Address): TradingKey | null {
  const v = user && getSecure(slot(user))
  if (!v) return null
  const k = JSON.parse(v) as TradingKey
  return k.expires > Date.now() + 60_000 ? k : null
}
export const forgetKey = (user: Address) => setSecure(slot(user), null)

export class AsterError extends Error {
  code: number
  constructor(code: number, msg: string) { super(msg); this.code = code }
}
export const NEEDS_DEPOSIT = -5050
async function read<T>(r: Response): Promise<T> {
  const j = (await r.json().catch(() => null)) as (T & { code?: number; msg?: string }) | null
  if (!r.ok || (j && typeof j.code === 'number' && j.code < 0)) throw new AsterError(j?.code ?? r.status, j?.msg ?? `Aster answered ${r.status}`)
  return j as T
}
const form = { 'content-type': 'application/x-www-form-urlencoded' }

export async function enableTrading(ctx: TxCtx) {
  await ensureChainOn(ctx, BSC_INDEX) // wallets refuse to sign for another chain's domain
  const user = ctx.account.address
  const key = generatePrivateKey()
  const agent = privateKeyToAccount(key).address
  const expires = Date.now() + 30 * 864e5
  const msg = `user=${user}&nonce=${nonce()}&agentName=baoqi&agentAddress=${agent}&expired=${expires}&signatureChainId=56&canSpotTrade=false&canPerpTrade=true&canWithdraw=false&ipWhitelist=`
  ctx.onPhase('confirming')
  const signature = await ctx.walletClient.signTypedData({ account: user, domain: domain(56), types: MSG, primaryType: 'Message', message: { msg } })
  ctx.onPhase('pending')
  await read(await fetch(`${API}/fapi/v3/registerAndApproveAgent`, { method: 'POST', headers: form, body: `${msg}&signature=${signature}` }))
  setSecure(slot(user), JSON.stringify({ key, address: agent, expires } satisfies TradingKey))
  ctx.onPhase('done')
}

// Revoke at Aster, then forget the key here.
export async function revokeKey(ctx: { walletClient: WalletClient; user: Address }, k: TradingKey) {
  const n = nonce()
  const signature = await ctx.walletClient.signTypedData({
    account: ctx.user, domain: domain(56), primaryType: 'DelAgent',
    types: { DelAgent: [{ name: 'AgentAddress', type: 'string' }, { name: 'AsterChain', type: 'string' }, { name: 'User', type: 'string' }, { name: 'Nonce', type: 'uint256' }] },
    message: { AgentAddress: k.address, AsterChain: 'Mainnet', User: ctx.user, Nonce: BigInt(n) },
  })
  await read(await fetch(`${API}/fapi/v3/agent`, { method: 'DELETE', headers: form, body: new URLSearchParams({ agentAddress: k.address, asterChain: 'Mainnet', user: ctx.user, nonce: n, signature, signatureChainId: '56' }) })).catch((e) => { if (!(e instanceof AsterError && /no agent/i.test(e.message))) throw e }) // already gone there
  forgetKey(ctx.user)
}

async function signed<T>(method: 'GET' | 'POST' | 'DELETE', path: string, user: Address, k: TradingKey, params: Record<string, string> = {}): Promise<T> {
  const query = new URLSearchParams({ ...params, user, signer: k.address, nonce: nonce() }).toString()
  const signature = await privateKeyToAccount(k.key).signTypedData({ domain: domain(TRADE_CHAIN), types: MSG, primaryType: 'Message', message: { msg: query } })
  return read<T>(await fetch(`${API}${path}?${query}&signature=${signature}`, { method }))
}

// ---------- account ----------

export type Position = { symbol: string; side: 'LONG' | 'SHORT'; positionSide: 'BOTH' | 'LONG' | 'SHORT'; qty: number; entry: number; mark: number; liq: number; lev: number; pnl: number; margin: number }
export type PerpAccount = { funded: boolean; available: number; equity: number; positions: Position[]; hedge: boolean }
type RawPos = { symbol: string; positionSide: Position['positionSide']; positionAmt: string; entryPrice: string; markPrice: string; liquidationPrice: string; leverage: string; unRealizedProfit: string; isolatedMargin: string; notional: string }

export async function readAccount(user: Address, k: TradingKey): Promise<PerpAccount> {
  try {
    const [bal, pos, mode] = await Promise.all([
      signed<{ asset: string; balance: string; availableBalance: string; crossUnPnl?: string }[]>('GET', '/fapi/v3/balance', user, k),
      signed<RawPos[]>('GET', '/fapi/v3/positionRisk', user, k),
      signed<{ dualSidePosition: boolean }>('GET', '/fapi/v3/positionSide/dual', user, k),
    ])
    const usdt = bal.find((b) => b.asset === 'USDT')
    const positions = pos.filter((p) => +p.positionAmt !== 0).map((p): Position => ({
      symbol: p.symbol, side: p.positionSide === 'BOTH' ? (+p.positionAmt > 0 ? 'LONG' : 'SHORT') : p.positionSide, positionSide: p.positionSide, qty: Math.abs(+p.positionAmt),
      entry: +p.entryPrice, mark: +p.markPrice, liq: +p.liquidationPrice, lev: +p.leverage, pnl: +p.unRealizedProfit, margin: +p.isolatedMargin || Math.abs(+p.notional) / +p.leverage,
    }))
    return { funded: true, available: +(usdt?.availableBalance ?? 0), equity: +(usdt?.balance ?? 0) + positions.reduce((s, p) => s + p.pnl, 0), positions, hedge: String(mode.dualSidePosition) === 'true' }
  } catch (e) {
    if (e instanceof AsterError && e.code === NEEDS_DEPOSIT) return { funded: false, available: 0, equity: 0, positions: [], hedge: false }
    throw e
  }
}
export const usePerpAccount = (user?: Address, k?: TradingKey | null) =>
  useQuery({ queryKey: ['perp-account', user, k?.address], queryFn: () => readAccount(user!, k!), enabled: !!user && !!k, refetchInterval: 8000, retry: 1 })

export type Fill = { symbol: string; side: 'BUY' | 'SELL'; price: string; qty: string; realizedPnl: string; commission: string; commissionAsset: string; time: number; id: number }
export const useFills = (symbol: string, user?: Address, k?: TradingKey | null, on = true) =>
  useQuery({ queryKey: ['perp-fills', user, k?.address, symbol], queryFn: async () => (await signed<Fill[]>('GET', '/fapi/v3/userTrades', user!, k!, { symbol, limit: '50' })).reverse(), enabled: !!user && !!k && on, retry: 0 })
export const useTakerFee = (symbol: string, user?: Address, k?: TradingKey | null, on = true) =>
  useQuery({ queryKey: ['perp-fee', user, k?.address, symbol], queryFn: async () => +(await signed<{ takerCommissionRate: string }>('GET', '/fapi/v3/commissionRate', user!, k!, { symbol })).takerCommissionRate, enabled: !!user && !!k && on, staleTime: 3600_000, retry: 0 })

// ---------- orders ----------

type OrderResult = { orderId: number; status: string; executedQty: string; avgPrice: string }
export const MAX_SLIP = 0.01

// Limit price for an order that should fill now: 1% past the mark at most, inside the exchange's own band.
export function worstPrice(mark: number, buy: boolean, r: Rules) {
  const band = buy ? Math.min(1 + MAX_SLIP, r.up) : Math.max(1 - MAX_SLIP, r.down)
  return floorTo(mark * band, r.tick)
}

// Immediate-or-cancel with a price limit, so a thin book can never fill worse than the price on the ticket.
async function take(user: Address, k: TradingKey, p: Record<string, string>) {
  return signed<OrderResult>('POST', '/fapi/v3/order', user, k, { type: 'LIMIT', timeInForce: 'IOC', newOrderRespType: 'RESULT', ...p })
}

export async function openPosition(user: Address, k: TradingKey, o: { symbol: string; long: boolean; qty: string; price: string; lev: number; hedge: boolean; hasPosition: boolean }) {
  // Margin type cannot change under an open position; -4046 means it is already isolated.
  if (!o.hasPosition) await signed('POST', '/fapi/v3/marginType', user, k, { symbol: o.symbol, marginType: 'ISOLATED' }).catch((e) => { if (!(e instanceof AsterError && e.code === -4046)) throw e })
  await signed('POST', '/fapi/v3/leverage', user, k, { symbol: o.symbol, leverage: String(o.lev) })
  return take(user, k, { symbol: o.symbol, side: o.long ? 'BUY' : 'SELL', quantity: o.qty, price: o.price, ...(o.hedge && { positionSide: o.long ? 'LONG' : 'SHORT' }) })
}
export async function closePosition(user: Address, k: TradingKey, p: Position) {
  const r = (await loadRules())[p.symbol]
  if (!r) throw new Error('This market is not available right now.')
  const { markPrice } = await get<{ markPrice: string }>(`/fapi/v1/premiumIndex?symbol=${p.symbol}`)
  const buy = p.side === 'SHORT'
  return take(user, k, { symbol: p.symbol, side: buy ? 'BUY' : 'SELL', quantity: floorTo(p.qty, r.step), price: worstPrice(+markPrice, buy, r), ...(p.positionSide === 'BOTH' ? { reduceOnly: 'true' } : { positionSide: p.positionSide }) })
}

// ---------- deposit ----------

const vaultAbi = parseAbi(['function depositFor(address currency, address forAddress, uint256 amount, uint256 broker) payable'])
export const useUsdtBalance = (user?: Address) => useQuery({
  queryKey: ['usdt-balance', user], enabled: !!user, refetchInterval: 20_000,
  queryFn: () => clientFor(BSC_INDEX).readContract({ address: ASTER_USDT, abi: erc20Abi, functionName: 'balanceOf', args: [user!] }),
})
// Approves exactly the amount, then deposits it into the user's own Aster futures account.
export async function depositUsdt(ctx: TxCtx, amount: bigint) {
  await ensureChainOn(ctx, BSC_INDEX)
  const c = clientFor(BSC_INDEX), user = ctx.account.address
  const allowance = await c.readContract({ address: ASTER_USDT, abi: erc20Abi, functionName: 'allowance', args: [user, ASTER_VAULT] })
  if (allowance < amount) {
    ctx.onPhase('approving')
    const hash = await ctx.walletClient.sendTransaction({ account: user, chain: null, to: ASTER_USDT, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [ASTER_VAULT, amount] }) })
    const r = await c.waitForTransactionReceipt({ hash, timeout: 180_000 })
    if (r.status !== 'success') throw new Error('The approval failed onchain. Nothing was deposited.')
  }
  ctx.onPhase('confirming')
  const hash = await ctx.walletClient.sendTransaction({ account: user, chain: null, to: ASTER_VAULT, data: encodeFunctionData({ abi: vaultAbi, functionName: 'depositFor', args: [ASTER_USDT, user, amount, 0n] }) })
  ctx.onPhase('pending')
  const r = await c.waitForTransactionReceipt({ hash, timeout: 180_000 })
  if (r.status !== 'success') throw new Error('The deposit failed onchain. Your USDT is still in your wallet.')
  ctx.onPhase('done')
  return hash
}

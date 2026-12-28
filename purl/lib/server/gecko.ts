import 'server-only'
import { GECKO_NETWORK, WETH, isMajor, sameAddr } from '../chain'
import type { Coin, MarketSnapshot, PoolRow, Timeframe } from '../types'
import { stockLogo } from '../stockLogos'

const BASE = `https://api.geckoterminal.com/api/v2/networks/${GECKO_NETWORK}`
const PAGES = 5 // 20 pools a page: the 100 most traded pools on the chain
const TTL = 90_000
const MIN_TRADERS = 10
const TF: Timeframe[] = ['1h', '6h', '24h']

let cache: { at: number; data: MarketSnapshot } | null = null
let inflight: Promise<MarketSnapshot> | null = null

type Raw = { data: any[]; included?: any[] }

async function page(n: number): Promise<Raw> {
  const r = await fetch(`${BASE}/pools?page=${n}&include=base_token,quote_token,dex`, {
    headers: { accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  })
  if (!r.ok) throw new Error(`gecko ${r.status}`)
  return r.json()
}

const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
  return Number.isFinite(n) ? n : 0
}
const numOrNull = (v: unknown) => {
  const n = parseFloat(String(v ?? ''))
  return Number.isFinite(n) ? n : null
}
const cleanName = (n: string) => n.replace(/\s*•\s*Robinhood Token\s*$/i, '').replace(/&amp;/g, '&').trim()
const addrOf = (id: string) => id.replace(`${GECKO_NETWORK}_`, '')

async function build(): Promise<MarketSnapshot> {
  const pages: Raw[] = []
  for (let i = 1; i <= PAGES; i++) {
    try {
      pages.push(await page(i))
    } catch (e) {
      if (i === 1) throw e
      break
    }
  }
  const tokens = new Map<string, any>()
  const dexes = new Map<string, string>()
  for (const p of pages)
    for (const inc of p.included ?? []) {
      if (inc.type === 'token') tokens.set(inc.id, inc.attributes)
      if (inc.type === 'dex') dexes.set(inc.id, inc.attributes?.name ?? inc.id)
    }

  const pools: PoolRow[] = []
  const seen = new Set<string>()
  for (const p of pages)
    for (const d of p.data ?? []) {
      const a = d.attributes
      if (seen.has(a.address)) continue
      seen.add(a.address)
      const bId = d.relationships?.base_token?.data?.id ?? ''
      const qId = d.relationships?.quote_token?.data?.id ?? ''
      const dexId = d.relationships?.dex?.data?.id ?? ''
      const b = tokens.get(bId) ?? {}
      const q = tokens.get(qId) ?? {}
      const fee = String(a.name).match(/([\d.]+)%\s*$/)
      const tx = a.transactions ?? {}
      pools.push({
        address: a.address,
        name: String(a.name).replace(/&amp;/g, '&'),
        dex: dexId,
        dexName: dexes.get(dexId) ?? dexId,
        base: addrOf(bId),
        quote: addrOf(qId),
        baseSymbol: b.symbol ?? '?',
        quoteSymbol: q.symbol ?? '?',
        feePct: fee ? parseFloat(fee[1]) : null,
        liquidityUsd: num(a.reserve_in_usd),
        volume: { '1h': num(a.volume_usd?.h1), '6h': num(a.volume_usd?.h6), '24h': num(a.volume_usd?.h24) },
        swaps: {
          '1h': num(tx.h1?.buys) + num(tx.h1?.sells),
          '6h': num(tx.h6?.buys) + num(tx.h6?.sells),
          '24h': num(tx.h24?.buys) + num(tx.h24?.sells),
        },
        traders24h: num(tx.h24?.buyers) + num(tx.h24?.sellers),
        change: {
          '1h': numOrNull(a.price_change_percentage?.h1),
          '6h': numOrNull(a.price_change_percentage?.h6),
          '24h': numOrNull(a.price_change_percentage?.h24),
        },
        basePriceUsd: num(a.base_token_price_usd),
        createdAt: a.pool_created_at ?? null,
        isUniV3: dexId === 'uniswap-v3-robinhood',
        // m5 is kept apart for the sparkline
        ...({ _m5: numOrNull(a.price_change_percentage?.m5), _quotePriceUsd: num(a.quote_token_price_usd) } as object),
      })
    }

  const listed = pools.filter((p) => (p.traders24h >= MIN_TRADERS || p.liquidityUsd > 50_000) && p.liquidityUsd > 0)

  // Group pools into coins. ETH / USDG pools count as ETH.
  type Acc = Coin & { _primaryLiq: number; _m5: number | null }
  const coins = new Map<string, Acc>()
  const tokenAttr = (addr: string) => tokens.get(`${GECKO_NETWORK}_${addr}`) ?? {}
  const sym = (addr: string) => String(tokenAttr(addr.toLowerCase()).symbol ?? '').toUpperCase()
  // Native ETH in v4 pools has its own placeholder address: treat it like WETH.
  const ethLike = (addr: string) => sameAddr(addr, WETH.address) || sym(addr) === 'ETH' || sym(addr) === 'WETH'
  const major = (addr: string) => isMajor(addr) || ethLike(addr) || sym(addr) === 'USDG'
  for (const p of listed) {
    let id: string
    let isBase = true
    if (major(p.base) && major(p.quote)) {
      id = 'eth'
      isBase = ethLike(p.base)
    } else if (major(p.base)) {
      id = p.quote.toLowerCase()
      isBase = false
    } else id = p.base.toLowerCase()

    let c = coins.get(id)
    if (!c) {
      const t = id === 'eth' ? tokenAttr(WETH.address.toLowerCase()) : tokenAttr(id)
      const rawName = id === 'eth' ? 'Ether' : String(t.name ?? '?')
      c = {
        id,
        symbol: id === 'eth' ? 'ETH' : String(t.symbol ?? '?'),
        name: cleanName(rawName),
        // Stock tokens share one generic Robinhood icon on GeckoTerminal; show the company's own logo.
        image:
          (id === 'eth' ? '/logos/eth.svg' : null) ??
          (/Robinhood Token/i.test(rawName) ? stockLogo(String(t.symbol ?? '')) : null) ??
          (t.image_url && !String(t.image_url).includes('missing') ? t.image_url : null),
        isStock: /Robinhood Token/i.test(rawName),
        priceUsd: 0,
        change: { '1h': null, '6h': null, '24h': null },
        spark: [],
        volume: { '1h': 0, '6h': 0, '24h': 0 },
        swaps: { '1h': 0, '6h': 0, '24h': 0 },
        liquidityUsd: 0,
        pools: [],
        _primaryLiq: -1,
        _m5: null,
      }
      coins.set(id, c)
    }
    for (const tf of TF) {
      c.volume[tf] += p.volume[tf]
      c.swaps[tf] += p.swaps[tf]
    }
    c.liquidityUsd += p.liquidityUsd
    c.pools.push(p.address)
    if (isBase && p.liquidityUsd > c._primaryLiq) {
      c._primaryLiq = p.liquidityUsd
      c.priceUsd = p.basePriceUsd
      c.change = { ...p.change }
      c._m5 = (p as any)._m5 ?? null
    } else if (c._primaryLiq < 0 && !c.priceUsd) {
      c.priceUsd = (p as any)._quotePriceUsd ?? 0
    }
  }

  const out: Coin[] = []
  for (const c of coins.values()) {
    const back = (chg: number | null) => (chg == null ? c.priceUsd : c.priceUsd / (1 + chg / 100))
    c.spark = [back(c.change['24h']), back(c.change['6h']), back(c.change['1h']), back(c._m5), c.priceUsd]
    const { _primaryLiq, _m5, ...rest } = c
    void _primaryLiq
    void _m5
    out.push(rest)
  }
  out.sort((a, b) => b.volume['24h'] - a.volume['24h'])

  const eth = out.find((c) => c.id === 'eth')
  const totals = {
    liquidity: listed.reduce((s, p) => s + p.liquidityUsd, 0),
    pools: listed.length,
    coins: out.length,
  } as MarketSnapshot['totals']
  for (const tf of TF) {
    totals[tf] = {
      volume: listed.reduce((s, p) => s + p.volume[tf], 0),
      swaps: listed.reduce((s, p) => s + p.swaps[tf], 0),
      fees: listed.reduce((s, p) => s + (p.feePct != null ? (p.volume[tf] * p.feePct) / 100 : 0), 0),
      up: out.filter((c) => (c.change[tf] ?? 0) > 0).length,
      down: out.filter((c) => (c.change[tf] ?? 0) < 0).length,
    }
  }

  for (const p of pools) {
    delete (p as any)._m5
    delete (p as any)._quotePriceUsd
  }

  return {
    updatedAt: Date.now(),
    ethUsd: eth?.priceUsd ?? 0,
    ethChange: eth?.change ?? { '1h': null, '6h': null, '24h': null },
    coins: out,
    pools: listed.sort((a, b) => b.volume['24h'] - a.volume['24h']),
    totals,
    source: 'live',
  }
}

export async function getMarket(): Promise<MarketSnapshot> {
  if (cache && Date.now() - cache.at < TTL) return cache.data
  if (!inflight)
    inflight = build()
      .then((data) => {
        cache = { at: Date.now(), data }
        return data
      })
      .catch((e) => {
        if (cache) return { ...cache.data, source: 'stale' as const }
        throw e
      })
      .finally(() => {
        inflight = null
      })
  return inflight
}


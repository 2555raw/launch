import { NextResponse, type NextRequest } from 'next/server'
import { GECKO_NETWORK } from '@/lib/chain'

export const dynamic = 'force-dynamic'
const TF: Record<string, [string, number]> = { '1m': ['minute', 1], '5m': ['minute', 5], '15m': ['minute', 15], '1h': ['hour', 1], '4h': ['hour', 4], '1d': ['day', 1] }
const cache = new Map<string, { at: number; body: unknown }>()
const inflight = new Map<string, Promise<unknown>>()

/** GeckoTerminal's free API rate-limits bursts (429): wait and try again a few times. */
async function fetchCandles(url: string) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(12_000) })
    if (r.ok) return r.json()
    if (r.status !== 429 || i >= 3) throw new Error(`gecko ${r.status}`)
    await new Promise((res) => setTimeout(res, 1_500 * (i + 1)))
  }
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const pool = q.get('pool') || ''
  const tf = q.get('tf') || '1h'
  const token = q.get('token') === 'quote' ? 'quote' : 'base'
  if (!/^0x([0-9a-fA-F]{40}|[0-9a-fA-F]{64})$/.test(pool) || !TF[tf]) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  const key = `${pool.toLowerCase()}:${tf}:${token}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < (tf === '1m' ? 20_000 : 60_000)) return NextResponse.json(hit.body)
  const [unit, agg] = TF[tf]
  try {
    const url = `https://api.geckoterminal.com/api/v2/networks/${GECKO_NETWORK}/pools/${pool}/ohlcv/${unit}?aggregate=${agg}&limit=500&currency=usd&token=${token}`
    let p = inflight.get(key)
    if (!p) {
      p = fetchCandles(url).finally(() => inflight.delete(key))
      inflight.set(key, p)
    }
    const j: any = await p
    const list: number[][] = j?.data?.attributes?.ohlcv_list ?? []
    const candles = list
      .map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }))
      .filter((x) => [x.o, x.h, x.l, x.c].every(Number.isFinite))
      .sort((a, b) => a.t - b.t)
    const body = { pool, tf, token, candles }
    cache.set(key, { at: Date.now(), body })
    if (cache.size > 300) cache.delete(cache.keys().next().value!)
    return NextResponse.json(body)
  } catch (e) {
    if (hit) return NextResponse.json(hit.body)
    return NextResponse.json({ error: (e as Error).message || 'chart unavailable' }, { status: 502 })
  }
}

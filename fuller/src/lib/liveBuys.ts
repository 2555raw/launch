// The latest buys across every market, shared by the strip at the top and the bell in the bottom bar: one websocket
// for the whole page. Aster's recent trades seed it, then its websocket keeps it live. A buy is a trade where the taker bought.
import { useSyncExternalStore } from 'react'
import { PERP_MARKETS, marketOf } from './aster'

export type Buy = { id: string; symbol: string; qty: number; price: number; time: number; usd: number; live: boolean }
type Agg = { a: number; p: string; q: string; T: number; m: boolean }
const API = 'https://fapi.asterdex.com'
const WS = `wss://fstream.asterdex.com/stream?streams=${PERP_MARKETS.map((m) => `${m.symbol.toLowerCase()}@aggTrade`).join('/')}`
const KEEP = 60

let buys: Buy[] = []
let started = false
const subs = new Set<() => void>()
const onLive = new Set<(b: Buy) => void>()
const emit = () => subs.forEach((f) => f())
const make = (symbol: string, x: Agg, live: boolean): Buy => ({ id: `${symbol}-${x.a}`, symbol, qty: +x.q, price: +x.p, time: x.T, usd: +x.q * +x.p, live })
const merge = (add: Buy[]) => {
  buys = [...new Map([...add, ...buys].map((x) => [x.id, x])).values()].sort((x, y) => y.time - x.time).slice(0, KEEP)
  emit()
}

function start() {
  if (started) return
  started = true
  void Promise.all(PERP_MARKETS.map(async (m) => {
    try {
      const r = (await (await fetch(`${API}/fapi/v1/aggTrades?symbol=${m.symbol}&limit=20`)).json()) as Agg[]
      return r.filter((x) => !x.m).map((x) => make(m.symbol, x, false))
    } catch { return [] }
  })).then((all) => merge(all.flat()))
  let wait = 1000
  const open = () => {
    const ws = new WebSocket(WS)
    ws.onopen = () => { wait = 1000 }
    ws.onmessage = (e) => {
      const d = (JSON.parse(e.data as string) as { data?: Agg & { s: string } }).data
      if (!d || d.m || !marketOf(d.s)) return
      const b = make(d.s, d, true)
      merge([b])
      onLive.forEach((f) => f(b))
    }
    ws.onclose = () => { setTimeout(open, wait); wait = Math.min(wait * 2, 30_000) }
  }
  open()
}

const subscribe = (f: () => void) => { start(); subs.add(f); return () => { subs.delete(f) } }
export const useLiveBuys = () => useSyncExternalStore(subscribe, () => buys)
export const onLiveBuy = (f: (b: Buy) => void) => { start(); onLive.add(f); return () => { onLive.delete(f) } }

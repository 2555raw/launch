import type { Live } from './chain'
import { DAYS, PEOPLE, person, type Basket } from './data'
import { paidFor, type Balances } from './trade'

/** A basket someone owns. `shares` is missing on the example portfolio. */
export type Position = { b: Basket; value: number; paid: number | null; shares?: bigint; bought?: string }

const example = (id: string, paid: number, at: number): Position => {
  const b = person(id)!
  return { b, paid, value: (paid * b.series[b.series.length - 1]) / b.series[at], bought: DAYS[at] }
}
export const EXAMPLE = [example('buffett', 2500, 20), example('musk', 1500, 40), example('vance', 800, 48), example('thompson', 500, 10)]
  .sort((a, b) => b.value - a.value)

export function owned(own: Balances | null, live: Live | null, address: string | null): Position[] {
  if (!own || !live || !address) return []
  return PEOPLE.flatMap((p): Position[] => {
    const shares = own.shares[p.id] ?? 0n
    const now = live.baskets[p.id]
    if (!shares || !now) return []
    const why = Object.fromEntries(p.holdings.map((h) => [h.s, h.why]))
    return [{
      b: { ...p, holdings: now.holdings.map((h) => ({ ...h, why: why[h.s] ?? '' })) },
      shares,
      value: (Number(shares) / 1e18) * now.price,
      paid: paidFor(address, p.id, shares),
    }]
  }).sort((a, b) => b.value - a.value)
}

/** All positions as one basket. */
export function combine(list: Position[]): { total: number; bucket: Basket } {
  const total = list.reduce((a, p) => a + p.value, 0)
  const sums = new Map<string, { v: number; from: string[] }>()
  for (const p of list)
    for (const h of p.b.holdings) {
      const x = sums.get(h.s) ?? { v: 0, from: [] }
      x.v += (p.value * h.w) / 100
      x.from.push(p.b.name)
      sums.set(h.s, x)
    }
  const holdings = [...sums].map(([s, x]) => ({ s, w: (100 * x.v) / total, why: x.from.join(', ') })).sort((a, b) => b.w - a.w)
  return { total, bucket: { id: 'combined', name: 'All your baskets', about: '', series: [100], holdings } }
}

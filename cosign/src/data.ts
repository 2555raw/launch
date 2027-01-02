import raw from './data.json'

export type Holding = { s: string; w: number; why: string }
export type Basket = { id: string; name: string; about: string; series: number[]; holdings: Holding[] }
/** cost: trading cost in % for a $100, $1,000 and $10,000 trade. */
export type Token = { name: string; address: string; cost: number[] }

export const TOKENS: Record<string, Token> = raw.tokens
export const DAYS: string[] = raw.days
export const SPY: number[] = raw.spy
export const PEOPLE: Basket[] = [...(raw.buckets as Basket[])].sort((a, b) => +(b.id === 'pelosi') - +(a.id === 'pelosi'))

export const person = (id: string) => PEOPLE.find((p) => p.id === id)
export const byWeight = (b: Basket) => [...b.holdings].sort((a, c) => c.w - a.w)
export const change = (series: number[]) => series[series.length - 1] - 100

export const FEATURED = ['pelosi', 'trump', 'musk', 'buffett', 'mrbeast'].map((id) => person(id)!)
export const ALL_SYMBOLS = [...new Set(PEOPLE.flatMap((p) => p.holdings.map((h) => h.s)))]

/** Estimated round-trip trading cost in dollars, or null when a holding is above the sizes measured. */
export function tradingCost(b: Basket, amount: number): number | null {
  let total = 0
  for (const h of b.holdings) {
    const part = (amount * h.w) / 100
    if (part > 10_000) return null
    const [c100, c1k, c10k] = TOKENS[h.s].cost
    const x = Math.log10(Math.max(part, 100)) - 2
    total += (part * (x <= 1 ? c100 + (c1k - c100) * x : c1k + (c10k - c1k) * (x - 1))) / 100
  }
  return total
}

/** What a buy costs: half the round trip plus the 0.5% fee. */
export const buyFees = (cost: number, amount: number) => cost / 2 + amount - amount / 1.005

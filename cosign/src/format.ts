export const usd = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n < 10 ? 2 : 0 })
export const usdCents = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
export const signedPct = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}%`
export const pct = (n: number) => `${+n.toFixed(1)}%`
export const day = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export const gain = (value: number, paid: number) =>
  `${value >= paid ? '+' : '−'}${usd(Math.abs(value - paid))} (${signedPct(100 * (value / paid - 1))})`
export const units = (raw: bigint, decimals: number) =>
  (Number(raw) / 10 ** decimals).toLocaleString('en-US', { maximumSignificantDigits: 5 })

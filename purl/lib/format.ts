export type Lang = 'en' | 'zh'

export function fmtUsd(n: number | null | undefined, digits?: number): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const a = Math.abs(n)
  const s = n < 0 ? '-' : ''
  if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(2)}B`
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(2)}M`
  if (a >= 1e3) return `${s}$${(a / 1e3).toFixed(1)}K`
  return `${s}$${a.toFixed(digits ?? (a >= 1 ? 0 : 2))}`
}

/** Prices: small numbers keep their significant digits, with zero runs folded as 0.0₅123. */
export function fmtPrice(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—'
  if (n >= 1000) return n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
  if (n >= 1) return n.toFixed(n >= 100 ? 2 : 4)
  if (n === 0) return '0'
  const str = n.toFixed(20)
  const m = str.match(/^0\.(0*)(\d{0,4})/)
  if (!m) return n.toPrecision(4)
  const zeros = m[1].length
  if (zeros >= 3) return `0.0${subscript(zeros)}${m[2]}`
  return n.toFixed(zeros + 4)
}

const SUB = '₀₁₂₃₄₅₆₇₈₉'
const subscript = (n: number) => String(n).split('').map((d) => SUB[+d]).join('')

export function fmtPct(n: number | null | undefined, digits = 2): string {
  if (n == null || !Number.isFinite(n)) return '—'
  return `${n > 0 ? '+' : ''}${n.toFixed(digits)}%`
}

export function fmtInt(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—'
  return Math.round(n).toLocaleString('en-US')
}

export function fmtAmount(n: number | null | undefined, max = 4): string {
  if (n == null || !Number.isFinite(n)) return '—'
  if (n === 0) return '0'
  if (Math.abs(n) < 1e-4) return '<0.0001'
  return n.toLocaleString('en-US', { maximumFractionDigits: Math.abs(n) >= 1000 ? 2 : max })
}

export function timeAgo(ts: number, lang: Lang): string {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000))
  const m = Math.floor(s / 60), h = Math.floor(s / 3600), d = Math.floor(s / 86400)
  if (lang === 'zh') return s < 60 ? `${s} 秒前` : m < 60 ? `${m} 分钟前` : h < 24 ? `${h} 小时前` : `${d} 天前`
  return s < 60 ? `${s}s ago` : m < 60 ? `${m}m ago` : h < 24 ? `${h}h ago` : `${d}d ago`
}

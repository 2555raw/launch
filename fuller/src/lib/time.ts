import { tr } from './i18n'

// How long ago, in a short form: 12s, 3m, 2h, 1d.
export const ago = (ms: number) => {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000))
  return s < 60 ? tr(`${s}s`, `${s}秒`) : s < 3600 ? tr(`${Math.round(s / 60)}m`, `${Math.round(s / 60)}分`) : s < 86400 ? tr(`${Math.round(s / 3600)}h`, `${Math.round(s / 3600)}小时`) : tr(`${Math.round(s / 86400)}d`, `${Math.round(s / 86400)}天`)
}

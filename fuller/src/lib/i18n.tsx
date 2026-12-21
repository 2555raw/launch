// Chinese and English, both written by hand. Chinese is the default; the 中/EN switch keeps the choice.
import type { ReactNode } from 'react'
const KEY = 'fuller-lang'
const lang = (() => { try { const v = localStorage.getItem(KEY); if (v) return v } catch { /* private mode */ } return 'zh' })()
export const isZh = lang === 'zh'
document.documentElement.lang = isZh ? 'zh-CN' : 'en'
export const tr = (en: string, zh: string) => (isZh ? zh : en)
export const T = ({ en, zh }: { en: ReactNode; zh: ReactNode }) => <>{isZh ? zh : en}</>
export function setLang(l: 'en' | 'zh') { if ((l === 'zh') === isZh) return; try { localStorage.setItem(KEY, l) } catch { /* private mode */ } location.reload() }

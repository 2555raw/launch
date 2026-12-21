// English and Chinese, both written by hand. The browser's language picks the first one shown.
import type { ReactNode } from 'react'
const KEY = 'fuller-lang'
const lang = (() => { try { const v = localStorage.getItem(KEY); if (v) return v } catch { /* private mode */ } return navigator.language.startsWith('zh') ? 'zh' : 'en' })()
export const isZh = lang === 'zh'
document.documentElement.lang = isZh ? 'zh-CN' : 'en'
export const tr = (en: string, zh: string) => (isZh ? zh : en)
export const T = ({ en, zh }: { en: ReactNode; zh: ReactNode }) => <>{isZh ? zh : en}</>
export function setLang(l: 'en' | 'zh') { if ((l === 'zh') === isZh) return; try { localStorage.setItem(KEY, l) } catch { /* private mode */ } location.reload() }

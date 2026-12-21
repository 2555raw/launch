// Hand-written Chinese for the parts people read first: the menus, the home page, the main buttons and the
// status bar. Everything else still goes through the page translator. Chinese text is marked translate="no"
// so the translator leaves it as written.
import type { ReactNode } from 'react'
import { currentLang } from './translate'

export const isZh = () => currentLang() === 'zh'

// A string for props (placeholders, labels passed down): the Chinese one when the site is in Chinese.
export const tr = (en: string, zh: string) => (isZh() ? zh : en)

// Text for rendering: the Chinese wrapped so the translator does not touch it.
export function T({ en, zh }: { en: ReactNode; zh: ReactNode }) {
  return isZh() ? <span className="notranslate" translate="no" lang="zh-CN">{zh}</span> : <>{en}</>
}

// The menus, by their English label.
const NAV_ZH: Record<string, string> = {
  Markets: '行情',
  Trade: '交易',
  Invest: '投资',
  Portfolio: '资产',
  Learn: '了解',
  'All markets': '全部市场',
  'Chinese stocks': '中国股票',
  ETFs: 'ETF 基金',
  Commodities: '大宗商品',
  Watchlist: '自选',
  Issuers: '发行方',
  '$BAOQI token': '$BAOQI 代币',
  Swap: '兑换',
  'Long and short': '做多与做空',
  Launch: '发行',
  'Send to another wallet': '转到其他钱包',
  'Limit orders': '限价单',
  'Auto-invest': '定投',
  'AI agent': 'AI 助手',
  Indexes: '指数',
  'Create an index': '创建指数',
  Vaults: '金库',
  'Stock pools': '股票流动性池',
  Docs: '文档',
  'Quantum security': '量子安全',
  'Smart contracts': '智能合约',
  FAQ: '常见问题',
  'What’s new': '更新日志',
}
export const navLabel = (label: string) => <T en={label} zh={NAV_ZH[label] ?? label} />

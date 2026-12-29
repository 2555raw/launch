import type { IconName } from './icons'

export type NavItem = { href: string; en: string; zh: string; icon: IconName }
export type NavGroup = { en: string; zh: string; items: NavItem[] }

export const APP_NAV: NavGroup[] = [
  {
    en: 'Core protocol',
    zh: '核心协议',
    items: [
      { href: '/dashboard', en: 'Dashboard', zh: '仪表盘', icon: 'dashboard' },
      { href: '/markets', en: 'Token market', zh: '代币市场', icon: 'markets' },
      { href: '/terminal', en: 'Weave terminal', zh: '编织终端', icon: 'terminal' },
      { href: '/positions', en: 'Positions', zh: '仓位', icon: 'positions' },
    ],
  },
  {
    en: 'Liquidity and data',
    zh: '流动性与数据',
    items: [
      { href: '/markets?kind=stocks', en: 'On-chain US stocks', zh: '链上美股', icon: 'stocks' },
      { href: '/markets?kind=cn', en: 'Chinese stocks', zh: '中概股', icon: 'cnstocks' },
      { href: '/map', en: 'Depth map', zh: '深度图', icon: 'map' },
      { href: '/stats', en: 'Statistics', zh: '统计', icon: 'stats' },
    ],
  },
  {
    en: 'Ecosystem',
    zh: '生态',
    items: [
      { href: '/community', en: 'Community', zh: '社区', icon: 'community' },
      { href: '/circles', en: 'Circles', zh: '圈子', icon: 'circles' },
      { href: '/launch', en: 'Launch', zh: '发行', icon: 'launch' },
      { href: '/overview', en: 'How it works', zh: '运作方式', icon: 'how' },
      { href: '/docs', en: 'Technical docs', zh: '技术文档', icon: 'docs' },
    ],
  },
]

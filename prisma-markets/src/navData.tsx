import type { ComponentType } from 'react'
import { BarsIcon, BoltIcon, BookIcon, BriefcaseIcon, BuildingIcon, CalendarIcon, DocIcon, GemIcon, GridIcon, HelpIcon, LayersIcon, LockIcon, PieIcon, RocketIcon, ShieldIcon, SparkIcon, SwapIcon, TargetIcon, TrendIcon, VaultIcon } from './components/icons'

export type NavItem = { label: string; icon: ComponentType<{ size?: number }>; path: string; soon?: boolean; divider?: boolean; action?: 'swap' | 'private' }
export type NavGroup = { label: string; match: string[]; items: NavItem[]; link?: NavItem }

const doc = (label: string, id: string, icon: NavItem['icon']): NavItem => ({ label, icon, path: `/docs#${id}` })

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Markets',
    match: ['/assets', '/issuers', '/watchlist'],
    items: [
      { label: 'All markets', icon: GridIcon, path: '/assets' },
      ...([
        ['Chinese stocks', 'Stocks', BarsIcon],
        ['ETFs', 'ETFs and Index Funds', PieIcon],
        ['Commodities', 'Commodities', GemIcon],
      ] as const).map(([label, category, icon]) => ({ label, icon, path: `/assets?category=${encodeURIComponent(category)}` })),
      { label: 'Watchlist', icon: TargetIcon, path: '/watchlist', divider: true },
      { label: 'Issuers', icon: BuildingIcon, path: '/issuers' },
      { label: '$BAOQI token', icon: GemIcon, path: '/token' },
    ],
  },
  {
    label: 'Trade',
    match: ['/', '/perps', '/orders', '/auto-invest', '/agent'],
    items: [
      { label: 'Swap', icon: SwapIcon, path: '/', action: 'swap' },
      { label: 'Long and short', icon: TrendIcon, path: '/perps' },
      { label: 'Send to another wallet', icon: LockIcon, path: '/', action: 'private' },
      { label: 'Limit orders', icon: TargetIcon, path: '/orders', divider: true },
      { label: 'Auto-invest', icon: CalendarIcon, path: '/auto-invest' },
      { label: 'AI agent', icon: SparkIcon, path: '/agent' },
    ],
  },
  {
    label: 'Invest',
    match: ['/index', '/rwa-baskets', '/vaults', '/pools', '/earn'],
    items: [
      { label: 'Indexes', icon: PieIcon, path: '/index' },
      { label: 'Create an index', icon: LayersIcon, path: '/index/create' },
      { label: 'Vaults', icon: VaultIcon, path: '/vaults', divider: true },
      { label: 'Stock pools', icon: BoltIcon, path: '/pools' },
    ],
  },
  { label: 'Launch', match: ['/launch'], items: [], link: { label: 'Launch', icon: RocketIcon, path: '/launch' } },
  { label: 'Portfolio', match: ['/portfolio', '/profile'], items: [], link: { label: 'Portfolio', icon: BriefcaseIcon, path: '/portfolio' } },
  {
    label: 'Learn',
    match: ['/docs', '/quantum', '/contracts', '/changelog'],
    items: [
      doc('Docs', 'overview', BookIcon),
      { label: 'Quantum security', icon: ShieldIcon, path: '/quantum' },
      { label: 'Smart contracts', icon: DocIcon, path: '/contracts' },
      doc('FAQ', 'faq', HelpIcon),
      { label: 'What’s new', icon: SparkIcon, path: '/changelog', divider: true },
    ],
  },
  { label: '$BAOQI', match: ['/token'], items: [], link: { label: '$BAOQI', icon: GemIcon, path: '/token' } },
]


export function groupMatches(group: NavGroup, pathname: string) {
  return group.match.some((m) => (m === '/' ? pathname === '/' : pathname.startsWith(m)))
}

export function itemActive(item: NavItem, pathname: string, search: string, hash: string) {
  if (item.action || item.soon) return false
  const [beforeHash, h] = item.path.split('#')
  const [p, q = ''] = beforeHash.split('?')
  return pathname === p && search.replace(/^\?/, '') === q && (!h || hash === `#${h}`)
}

export function scrollToId(id: string, tries = 30) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  else if (tries > 0) setTimeout(() => scrollToId(id, tries - 1), 100)
}

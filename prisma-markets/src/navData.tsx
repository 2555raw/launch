import type { ComponentType } from 'react'
import { BankIcon, BarsIcon, BoltIcon, BookIcon, BriefcaseIcon, BuildingIcon, CalendarIcon, CheckIcon, DocIcon, DropIcon, GemIcon, GridIcon, HandCoinIcon, HelpIcon, LayersIcon, LockIcon, PieIcon, ReceiptIcon, RefreshIcon, SearchIcon, ShieldIcon, SparkIcon, SwapIcon, TargetIcon, TrendIcon, UsersIcon, VaultIcon } from './components/icons'

export type NavItem = { label: string; icon: ComponentType<{ size?: number }>; path: string; soon?: boolean; divider?: boolean; action?: 'swap' | 'private' }
export type NavGroup = { label: string; match: string[]; items: NavItem[]; link?: NavItem }

const doc = (label: string, id: string, icon: NavItem['icon']): NavItem => ({ label, icon, path: `/docs#${id}` })

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Markets',
    match: ['/assets', '/issuers', '/private-markets'],
    items: [
      { label: 'All assets', icon: GridIcon, path: '/assets' },
      { label: 'Watchlist', icon: TargetIcon, path: '/watchlist' },
      ...([
        ['Stocks', BarsIcon],
        ['ETFs and Index Funds', PieIcon],
        ['Commodities', GemIcon],
        ['Private Credit', DocIcon],
        ['Treasuries', BankIcon],
      ] as const).map(([label, icon]) => ({ label, icon, path: `/assets?category=${encodeURIComponent(label)}` })),
      { label: 'Private Markets', icon: LockIcon, path: '/private-markets' },
      { label: 'Issuers', icon: BuildingIcon, path: '/issuers', divider: true },
    ],
  },
  {
    label: 'Baskets',
    match: ['/index', '/rwa-baskets', '/vaults'],
    items: [
      { label: 'Index', icon: PieIcon, path: '/index' },
      { label: 'Make your own index', icon: PieIcon, path: '/index/create' },
      { label: 'Community indexes', icon: UsersIcon, path: '/index/community' },
      { label: 'Automated Baskets', icon: RefreshIcon, path: '/rwa-baskets#automated', divider: true },
      { label: 'Index Baskets', icon: LayersIcon, path: '/rwa-baskets#baskets' },
      { label: 'Discover all Baskets', icon: SearchIcon, path: '/rwa-baskets/discover' },
      { label: 'Vaults', icon: VaultIcon, path: '/vaults', divider: true },
    ],
  },
  {
    label: 'Earn',
    match: ['/rwa-pools', '/pools', '/earn'],
    items: [{ label: 'Stock Pools', icon: BoltIcon, path: '/pools' }, { label: 'Tokenized Pools', icon: DropIcon, path: '/rwa-pools' }],
  },
  {
    label: 'Lend and Borrow',
    match: ['/lend'],
    items: [
      { label: 'Lend and Borrow', icon: HandCoinIcon, path: '/lend' },
      { label: 'Multiply', icon: TrendIcon, path: '/lend?tab=multiply' },
    ],
  },
  {
    label: 'Trade',
    match: ['/'],
    items: [
      { label: 'Swap and Bridge', icon: SwapIcon, path: '/', action: 'swap' },
      { label: 'Swap to another wallet', icon: LockIcon, path: '/', action: 'private' },
      { label: 'Auto-Invest', icon: CalendarIcon, path: '/auto-invest', divider: true },
      { label: 'Orders', icon: TargetIcon, path: '/orders' },
      { label: 'Agent', icon: SparkIcon, path: '/agent' },
      { label: 'The Assetra app', icon: SparkIcon, path: '/app', divider: true },
      { label: 'Notifications', icon: SparkIcon, path: '/notifications' },
    ],
  },
  { label: 'Portfolio', match: ['/portfolio', '/profile'], items: [], link: { label: 'Portfolio', icon: BriefcaseIcon, path: '/portfolio' } },
  {
    label: 'Docs',
    match: ['/docs'],
    items: [
      { label: 'Quantum security', icon: ShieldIcon, path: '/quantum' },
      { label: 'Smart contracts', icon: ShieldIcon, path: '/contracts' },
      { label: 'What’s new', icon: SparkIcon, path: '/changelog' },
      doc('Overview', 'overview', BookIcon),
      doc('Tokenized Baskets', 'tokenized-baskets', LayersIcon),
      doc('Tokenized Pools', 'tokenized-pools', DropIcon),
      doc('Stock Pools', 'verdex-pools', BoltIcon),
      doc('Private Markets', 'private-markets', LockIcon),
      doc('Index', 'verdex-index', PieIcon),
      doc('API', 'api', DocIcon),
      doc('Lend and Borrow', 'lend-and-borrow', HandCoinIcon),
      doc('Fees', 'fees', ReceiptIcon),
      doc('Safety', 'safety', ShieldIcon),
      doc('Audit', 'audit', CheckIcon),
      doc('FAQ', 'faq', HelpIcon),
    ],
  },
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

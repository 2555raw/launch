import type { ComponentType } from 'react'
import { BankIcon, BarsIcon, BoltIcon, BookIcon, BriefcaseIcon, BuildingIcon, CalendarIcon, CheckIcon, DocIcon, DropIcon, GemIcon, GridIcon, HandCoinIcon, HelpIcon, LayersIcon, LockIcon, PercentIcon, PieIcon, ReceiptIcon, RefreshIcon, RocketIcon, SearchIcon, ShieldIcon, SparkIcon, SwapIcon, TargetIcon, TrendIcon, UsersIcon, VaultIcon } from './components/icons'

export type NavItem = { label: string; icon: ComponentType<{ size?: number }>; path: string; soon?: boolean; divider?: boolean; action?: 'swap' | 'private' }
export type NavGroup = { label: string; match: string[]; items: NavItem[]; link?: NavItem }

const doc = (label: string, id: string, icon: NavItem['icon']): NavItem => ({ label, icon, path: `/docs#${id}` })

// Every destination, grouped as before. The nav shows a short selection of it (NAV_GROUPS below);
// the rest stays reachable by its URL, from the pages and from the footer.
const CATALOG: NavGroup[] = [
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
    match: ['/index', '/rwa-baskets', '/vaults', '/strategies', '/launch'],
    items: [
      { label: 'Index', icon: PieIcon, path: '/index' },
      { label: 'Make your own index', icon: PieIcon, path: '/index/create' },
      { label: 'Community indexes', icon: UsersIcon, path: '/index/community' },
      { label: 'Index league', icon: BarsIcon, path: '/league' },
      { label: 'Automated Baskets', icon: RefreshIcon, path: '/rwa-baskets#automated', divider: true },
      { label: 'Index Baskets', icon: LayersIcon, path: '/rwa-baskets#baskets' },
      { label: 'Discover all Baskets', icon: SearchIcon, path: '/rwa-baskets/discover' },
      { label: 'Vaults', icon: VaultIcon, path: '/vaults', divider: true },
      { label: 'Strategies', icon: UsersIcon, path: '/strategies' },
      { label: 'Launchpad', icon: RocketIcon, path: '/launch', divider: true },
    ],
  },
  {
    label: 'Earn',
    match: ['/rwa-pools', '/pools', '/yield', '/earn'],
    items: [{ label: 'Yield on idle USDG', icon: PercentIcon, path: '/earn/idle' }, { label: 'Stock Pools', icon: BoltIcon, path: '/pools' }, { label: 'Tokenized Pools', icon: DropIcon, path: '/rwa-pools' }, { label: 'Asset Yield', icon: PercentIcon, path: '/yield', divider: true }],
  },
  {
    label: 'Lend and Borrow',
    match: ['/lend'],
    items: [
      { label: 'Stock Lend', icon: HandCoinIcon, path: '/lend/markets' },
      { label: 'Term loans', icon: HandCoinIcon, path: '/lend/term' },
      { label: 'Leverage', icon: TrendIcon, path: '/leverage' },
      { label: 'Solana baskets', icon: PieIcon, path: '/solana' },
      { label: 'Orders without you', icon: TargetIcon, path: '/orders/without-you' },
      { label: 'Vaults without you', icon: VaultIcon, path: '/vaults/without-you' },
      { label: 'Copy a wallet', icon: SearchIcon, path: '/copy' },
      { label: 'Gift a stock', icon: GemIcon, path: '/gift' },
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
      { label: 'Auto-Invest without you', icon: RefreshIcon, path: '/auto-invest/without-you' },
      { label: 'Auto-Invest into any index', icon: RefreshIcon, path: '/index/auto-invest' },
      { label: 'Orders', icon: TargetIcon, path: '/orders' },
      { label: 'Stock options', icon: TargetIcon, path: '/options' },
      { label: 'Agent', icon: SparkIcon, path: '/agent' },
      { label: 'Agent without you', icon: SparkIcon, path: '/agent/without-you' },
      { label: 'The Assetria app', icon: SparkIcon, path: '/app', divider: true },
      { label: 'Notifications', icon: SparkIcon, path: '/notifications' },
      { label: 'Share cards', icon: SparkIcon, path: '/share', divider: true },
    ],
  },
  { label: 'Portfolio', match: ['/portfolio', '/profile'], items: [], link: { label: 'Portfolio', icon: BriefcaseIcon, path: '/portfolio' } },
  {
    label: 'Docs',
    match: ['/docs'],
    items: [
      { label: 'Quantum security', icon: ShieldIcon, path: '/quantum' },
      { label: 'What’s new', icon: SparkIcon, path: '/changelog' },
      { label: 'Article', icon: BookIcon, path: '/article' },
      doc('Overview', 'overview', BookIcon),
      doc('Tokenized Baskets', 'tokenized-baskets', LayersIcon),
      doc('Tokenized Pools', 'tokenized-pools', DropIcon),
      doc('Stock Pools', 'verdex-pools', BoltIcon),
      doc('Asset Yield', 'asset-yield', PercentIcon),
      doc('Launchpad', 'launchpad', RocketIcon),
      doc('Private Markets', 'private-markets', LockIcon),
      doc('Auto-Invest without you', 'auto-invest-without-you', RefreshIcon),
      doc('Index', 'verdex-index', PieIcon),
      doc('Stock Lend', 'verdex-lend', HandCoinIcon),
      doc('Leverage', 'leverage', TrendIcon),
      doc('Orders without you', 'orders-without-you', TargetIcon),
      doc('Vaults without you', 'vaults-without-you', VaultIcon),
      doc('Agent without you', 'agent-without-you', SparkIcon),
      doc('Copy a wallet', 'copy-a-wallet', SearchIcon),
      doc('API', 'api', DocIcon),
      doc('Lend and Borrow', 'lend-and-borrow', HandCoinIcon),
      doc('Fees', 'fees', ReceiptIcon),
      doc('Safety', 'safety', ShieldIcon),
      doc('Audit', 'audit', CheckIcon),
      doc('FAQ', 'faq', HelpIcon),
    ],
  },
]

export const ALL_NAV_ITEMS = CATALOG.flatMap((g) => g.items)
const pick = (...labels: string[]) => labels.map((l) => {
  const item = ALL_NAV_ITEMS.find((i) => i.label === l)
  if (!item) throw new Error(`nav item ${l} missing`)
  return { ...item, divider: false }
})

// The main menu: five entries, a few destinations each.
export const NAV_GROUPS: NavGroup[] = [
  { label: 'Markets', match: ['/assets', '/issuers', '/watchlist'], items: pick('All assets', 'Stocks', 'ETFs and Index Funds', 'Commodities', 'Treasuries', 'Watchlist') },
  { label: 'Trade', match: ['/', '/orders', '/auto-invest'], items: pick('Swap and Bridge', 'Auto-Invest', 'Orders') },
  { label: 'Earn', match: ['/lend', '/pools', '/yield', '/vaults'], items: pick('Lend and Borrow', 'Stock Pools', 'Asset Yield', 'Vaults') },
  { label: 'Portfolio', match: ['/portfolio', '/profile'], items: [], link: { label: 'Portfolio', icon: BriefcaseIcon, path: '/portfolio' } },
  { label: 'Docs', match: ['/docs', '/quantum'], items: [], link: { label: 'Docs', icon: BookIcon, path: '/docs' } },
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

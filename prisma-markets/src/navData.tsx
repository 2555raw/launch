import type { ComponentType } from 'react'
import { BankIcon, BarsIcon, BookIcon, BriefcaseIcon, BuildingIcon, CheckIcon, DocIcon, DropIcon, GemIcon, GridIcon, HelpIcon, LockIcon, PercentIcon, PieIcon, ReceiptIcon, ShieldIcon, SparkIcon, SwapIcon, TargetIcon } from './components/icons'

export type NavItem = { label: string; icon: ComponentType<{ size?: number }>; path: string; soon?: boolean; divider?: boolean; action?: 'swap' | 'private' }
export type NavGroup = { label: string; match: string[]; items: NavItem[]; link?: NavItem }

const doc = (label: string, id: string, icon: NavItem['icon']): NavItem => ({ label, icon, path: `/docs#${id}` })

// Every destination. The nav shows a short selection of it (NAV_GROUPS below); the rest stays
// reachable from the pages and from the footer.
const CATALOG: NavGroup[] = [
  {
    label: 'Markets',
    match: ['/assets', '/issuers'],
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
      { label: 'Issuers', icon: BuildingIcon, path: '/issuers', divider: true },
    ],
  },
  {
    label: 'Earn',
    match: ['/rwa-pools', '/yield'],
    items: [{ label: 'Tokenized Pools', icon: DropIcon, path: '/rwa-pools' }, { label: 'Asset Yield', icon: PercentIcon, path: '/yield' }],
  },
  {
    label: 'Trade',
    match: ['/'],
    items: [
      { label: 'Swap and Bridge', icon: SwapIcon, path: '/', action: 'swap' },
      { label: 'Swap to another wallet', icon: LockIcon, path: '/', action: 'private' },
      { label: 'Limit orders', icon: TargetIcon, path: '/orders' },
      { label: 'Portfolio', icon: BriefcaseIcon, path: '/portfolio' },
      { label: 'The Assetria app', icon: SparkIcon, path: '/app', divider: true },
    ],
  },
  {
    label: 'Docs',
    match: ['/docs'],
    items: [
      { label: 'Quantum security', icon: ShieldIcon, path: '/quantum' },
      { label: 'What’s new', icon: SparkIcon, path: '/changelog' },
      doc('Overview', 'overview', BookIcon),
      doc('Limit orders', 'limit-orders', TargetIcon),
      doc('Tokenized Pools', 'tokenized-pools', DropIcon),
      doc('Asset Yield', 'asset-yield', PercentIcon),
      doc('API', 'api', DocIcon),
      doc('Fees', 'fees', ReceiptIcon),
      doc('Safety', 'safety', ShieldIcon),
      doc('Contracts and audits', 'audit', CheckIcon),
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
  { label: 'Trade', match: ['/', '/orders'], items: pick('Swap and Bridge', 'Limit orders') },
  { label: 'Earn', match: ['/yield', '/rwa-pools'], items: pick('Asset Yield', 'Tokenized Pools') },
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

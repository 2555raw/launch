// The top bar: mark and name, the sections (a dot marks the one you are on), company search, language,
// and the two actions.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Avatar, Box, Button, InputBase, Typography } from '@mui/material'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BRAND, gutter, t } from '../theme/tokens'
import { corners, Bt, Ct } from '../theme/styles'
import { T, isZh, setLang, tr } from '../lib/i18n'
import { PERP_MARKETS, usePerpStats } from '../lib/aster'
import { Pct } from './ui'
import { Wordmark } from './Logo'
import { WalletButton } from './Wallet'
import { XENETRA } from '../lib/xenetraToken'
import { BookIcon, BridgeIcon, RocketIcon, SearchIcon, SendIcon, SwapIcon, TrendIcon, WalletIcon } from './icons'

export const NAV = [
  { to: '/markets', en: 'Markets', zh: '市场' },
  { to: '/shares', en: 'Buy shares', zh: '买股票', short: 'Shares', shortZh: '股票' },
  { to: '/swap', en: 'Swap', zh: '兑换' },
  { to: '/bridge', en: 'Bridge', zh: '跨链', desktop: true },
  { to: '/send', en: 'Send', zh: '发送', desktop: true },
  { to: '/launch', en: 'Launch', zh: '发行' },
  { to: '/chat', en: 'AI chat', zh: 'AI 对话', short: 'AI', shortZh: 'AI' },
  { to: '/about', en: 'How it works', zh: '说明', short: 'About', shortZh: '说明', desktop: true },
] as { to: string; en: string; zh: string; short?: string; shortZh?: string; desktop?: boolean }[]
export const isOn = (to: string, path: string) => path.startsWith(to) || (to === '/markets' && path.startsWith('/trade')) || (to === '/launch' && path.startsWith('/token'))
// The page you are on: its name between brackets, underlined in the brand gradient.
export const BRAND_LINE = 'linear-gradient(90deg, #BDF4FF, #6FD6F5, #2FA4F5, #1F5EFF, #1236B0, #07195A)'
export function Current({ on, children }: { on: boolean; children: ReactNode }) {
  const br = { color: t.color.text, fontWeight: 400 }
  return (
    <Box component="span" sx={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
      {on && <Box component="span" aria-hidden sx={br}>[</Box>}{children}{on && <Box component="span" aria-hidden sx={br}>]</Box>}
      <Box component="span" aria-hidden sx={{ position: 'absolute', left: 0, right: 0, bottom: -6, height: 2, borderRadius: 1, background: BRAND_LINE, opacity: on ? 1 : 0, transform: on ? 'scaleX(1)' : 'scaleX(.4)', transition: `opacity ${t.motion.fast}, transform ${t.motion.fast}` }} />
    </Box>
  )
}
const white = { ...Bt, height: 36, px: 1.75, fontSize: 14, fontWeight: 500, borderRadius: '8px' }

function CompanySearch({ wide = false }: { wide?: boolean }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  const box = useRef<HTMLInputElement>(null)
  const go = useNavigate()
  const k = q.trim().toLowerCase()
  const { data: stats } = usePerpStats()
  // With nothing typed yet, the list opens on today's biggest moves.
  const hits = k ? PERP_MARKETS.filter((m) => `${m.ticker} ${m.name} ${m.zh}`.toLowerCase().includes(k)).slice(0, 7)
    : [...PERP_MARKETS].sort((a, b) => Math.abs(stats?.[b.symbol]?.change ?? 0) - Math.abs(stats?.[a.symbol]?.change ?? 0)).slice(0, 6)
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement))) { e.preventDefault(); box.current?.focus() } }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
  const pick = (ticker: string) => { setQ(''); setOpen(false); box.current?.blur(); go(`/trade/${ticker}`) }
  return (
    <Box sx={{ position: 'relative', display: wide ? 'block' : { xs: 'none', lg: 'block' } }}>
      <Box sx={{ ...corners, display: 'flex', alignItems: 'center', gap: 1, width: wide ? 'auto' : 210, height: 36, px: 1.25, borderRadius: '2px', background: t.color.tile, color: t.color.textLabel, '&::before, &::after': { borderColor: t.color.text }, '&:focus-within': { background: t.color.chip } }}>
        <SearchIcon size={15} />
        <InputBase inputRef={box} value={q} placeholder={tr('Search companies', '搜索公司')} inputProps={{ 'aria-label': tr('Search companies', '搜索公司'), role: 'combobox', 'aria-expanded': open && !!hits.length, 'aria-controls': 'search-list' }}
          onChange={(e) => { setQ(e.target.value); setI(0); setOpen(true) }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, hits.length - 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)) } else if (e.key === 'Enter' && hits[i]) pick(hits[i].ticker); else if (e.key === 'Escape') box.current?.blur() }}
          sx={{ flex: 1, fontSize: 13, color: t.color.text }} />
        <Box component="kbd" aria-hidden sx={{ fontFamily: 'inherit', fontSize: 11, px: 0.6, borderRadius: '4px', border: `1px solid ${t.color.border}` }}>⌘K</Box>
      </Box>
      {open && hits.length > 0 && (
        <Box id="search-list" role="listbox" sx={{ ...Ct, position: 'absolute', top: 42, left: 0, width: wide ? '100%' : 280, boxSizing: 'border-box', zIndex: 5, p: 0.75 }}>
          {!k && <Typography sx={{ px: 1.25, pt: 0.75, pb: 0.5, fontSize: 12, color: t.color.textLabel }}><T en="Moving most today" zh="今日涨跌最大" /></Typography>}
          {hits.map((m, n) => (
            <Box key={m.symbol} role="option" aria-selected={n === i} onMouseDown={() => pick(m.ticker)} onMouseEnter={() => setI(n)} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1.25, py: 1, borderRadius: '8px', cursor: 'pointer', fontSize: 14, background: n === i ? t.color.hover : 'transparent' }}>
              <Avatar src={m.logo} sx={{ width: 22, height: 22, background: '#fff', fontSize: 11 }}>{m.ticker[0]}</Avatar>
              <Box component="span" sx={{ flex: 1 }}>{tr(m.name, m.zh)}</Box><Box component="span" sx={{ fontSize: 12, color: t.color.textLabel }}>{m.ticker}</Box>{!k && <Box component="span" sx={{ fontSize: 12, minWidth: 52, textAlign: 'right' }}><Pct v={stats?.[m.symbol]?.change} /></Box>}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}

export function Lang() {
  const opt = (on: boolean) => ({ all: 'unset', cursor: 'pointer', px: 1, height: 26, display: 'grid', placeItems: 'center', borderRadius: '6px', fontSize: 12, fontWeight: 500, color: on ? t.color.onButton : t.color.textMuted, background: on ? t.color.button : 'transparent', '&:focus-visible': { outline: `2px solid ${t.color.accent}` } }) as const
  return (
    <Box role="group" aria-label="Language / 语言" sx={{ display: 'flex', gap: 0.25, p: '4px', borderRadius: '8px', border: `1px solid ${t.color.border}` }}>
      <Box component="button" type="button" lang="zh-CN" aria-pressed={isZh} onClick={() => setLang('zh')} sx={opt(isZh)}>中</Box>
      <Box component="button" type="button" aria-pressed={!isZh} onClick={() => setLang('en')} sx={opt(!isZh)}>EN</Box>
    </Box>
  )
}

// The app pages (markets, trading, launching, docs) use a side menu on wide screens instead of the top bar.
export const isApp = (path: string) => path !== '/'
export const SIDE = 248

export function Sidebar() {
  const { pathname, hash } = useLocation()
  const groups: [string, string, [string, string, string, typeof TrendIcon][]][] = [
    ['Trade', '交易', [['/markets', 'Markets', '全部市场', TrendIcon], ['/markets#cn', 'Chinese companies', '中国公司', TrendIcon], ['/markets#us', 'US companies', '美国公司', TrendIcon], ['/shares', 'Buy shares', '买股票代币', WalletIcon], ['/swap', 'Swap', '兑换', SwapIcon], ['/bridge', 'Bridge', '跨链', BridgeIcon], ['/send', 'Send', '发送', SendIcon]]],
    ['Launch', '发行', [['/launch', 'Launch a token', '发行代币', RocketIcon], ['/launch#mine', 'My launches', '我的发行', RocketIcon]]],
    ['AI', 'AI', [['/chat', 'Private AI chat', '私密 AI 对话', BookIcon]]],
    ['Learn', '了解', [['/about', 'How it works', '说明', BookIcon], ['/docs', 'Docs', '文档', BookIcon]]],
  ]
  const here = pathname + hash
  if (!isApp(pathname)) return null
  const active = (to: string) => to.includes('#') ? here === to : (here === to || (to === '/markets' && pathname.startsWith('/trade')))
  return (
    <Box component="aside" aria-label={tr('Menu', '菜单')} sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', position: 'fixed', zIndex: 21, top: 12, bottom: 50, left: 12, width: SIDE - 24, boxSizing: 'border-box', p: 1.5, borderRadius: '16px', border: `1px solid ${t.color.border}`, background: t.color.panel, overflowY: 'auto' }}>
      <Box component={Link} to="/" aria-label={BRAND.name} sx={{ textDecoration: 'none', px: 1, pt: 0.75, pb: 2.25 }}><Wordmark size={18} /></Box>
      <Box sx={{ display: 'grid', '& > button, & > a': { width: '100%', justifyContent: 'flex-start' } }}><WalletButton /></Box>
      <Box sx={{ mt: 1.25 }}><CompanySearch wide /></Box>
      <TickerPill wide />
      <Box component="nav" aria-label={tr('Main', '主导航')} sx={{ mt: 1 }}>
        {groups.map(([en, zh, items]) => (
          <Box key={en} sx={{ mt: 2 }}>
            <Typography component="h2" sx={{ px: 1.25, mb: 0.5, fontSize: 12, color: t.color.textLabel }}><T en={en} zh={zh} /></Typography>
            {items.map(([to, e, z, Icon]) => {
              const on = active(to)
              return (
                <Box key={to} component={NavLink} to={to} aria-current={on ? 'page' : undefined} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, height: 38, px: 1.25, borderRadius: '9px', fontSize: 14, fontWeight: on ? 600 : 400, textDecoration: 'none', color: on ? t.color.text : t.color.textMuted, background: on ? t.color.active : 'transparent', '&:hover': { color: t.color.text, background: on ? t.color.active : t.color.hover }, '&:focus-visible': { outline: `2px solid ${t.color.accent}` } }}>
                  <Icon size={16} /><Current on={on}><T en={e} zh={z} /></Current>
                </Box>
              )
            })}
          </Box>
        ))}
      </Box>
      <Box sx={{ mt: 'auto', pt: 2, display: 'flex', alignItems: 'center', px: 0.5, pb: 0.5 }}>
        <Typography sx={{ fontSize: 11, color: t.color.textLabel, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>BNB Chain · 56</Typography>
      </Box>
    </Box>
  )
}

// The site's own ticker, always one click away.
function TickerPill({ wide = false }: { wide?: boolean }) {
  const on = useLocation().pathname === '/xenetra'
  return (
    <Box component={Link} to="/xenetra" aria-current={on ? 'page' : undefined} sx={{ ...corners, display: wide ? 'flex' : { xs: 'none', sm: 'inline-flex' }, alignItems: 'center', justifyContent: wide ? 'space-between' : 'center', gap: 1, mt: wide ? 1.5 : 0, height: wide ? 40 : 36, px: 1.5, textDecoration: 'none', color: t.color.text, fontSize: 13, fontWeight: 700, letterSpacing: '.08em', background: on ? t.color.tile : 'transparent', '&:hover': { background: t.color.tile }, '&:focus-visible': { outline: `2px solid ${t.color.accent}`, outlineOffset: 2 } }}>
      <span>${XENETRA.ticker}</span>{wide && <Box component="span" sx={{ fontSize: 11, fontWeight: 500, letterSpacing: 0, color: t.color.textLabel }}>{XENETRA.ca ? tr('Live', '已上线') : tr('Soon', '即将发行')}</Box>}
    </Box>
  )
}

export function Header() {
  const { pathname } = useLocation()
  return (
    <Box component="header" sx={{ display: isApp(pathname) ? { xs: 'block', md: 'none' } : 'block', position: 'sticky', top: 0, zIndex: 20, background: t.color.page, borderBottom: `1px solid ${t.color.border}` }}>
      <Box sx={{ px: gutter, height: 64, display: 'flex', alignItems: 'center', gap: { xs: 1, md: 5 } }}>
        <Box component={Link} to="/" aria-label={BRAND.name} sx={{ textDecoration: 'none', borderRadius: '4px', '&:focus-visible': { outline: `2px solid ${t.color.accent}`, outlineOffset: 4 } }}><Wordmark size={19} /></Box>
        <Box component="nav" aria-label={tr('Main', '主导航')} sx={{ display: { xs: 'none', md: 'flex' }, gap: 2 }}>
          {NAV.map((n) => {
            const on = isOn(n.to, pathname)
            return (
              <Box key={n.to} component={NavLink} to={n.to} aria-current={on ? 'page' : undefined} sx={{ display: 'inline-flex', alignItems: 'center', fontSize: 14, fontWeight: on ? 600 : 400, textDecoration: 'none', color: on ? t.color.text : t.color.textMuted, '&:hover': { color: t.color.text }, '&:focus-visible': { outline: `2px solid ${t.color.accent}`, outlineOffset: 4, borderRadius: '4px' } }}>
                <Current on={on}><T en={n.en} zh={n.zh} /></Current>
              </Box>
            )
          })}
        </Box>
        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1 }}>
          <TickerPill />
          <CompanySearch />
          <Lang />
          <Button component={Link} to="/launch" sx={{ ...white, display: { xs: 'none', sm: 'inline-flex' } }}><T en="Launch a token" zh="发行代币" /></Button>
          <WalletButton />
        </Box>
      </Box>
    </Box>
  )
}

export function Tabs() {
  const { pathname } = useLocation()
  return (
    <Box component="nav" aria-label={tr('Sections', '栏目')} sx={{ display: { xs: 'grid', md: 'none' }, gridTemplateColumns: 'repeat(5,1fr)', position: 'fixed', zIndex: 20, insetInline: 0, bottom: 0, pb: 'env(safe-area-inset-bottom,0px)', background: t.color.page, borderTop: `1px solid ${t.color.border}` }}>
      {NAV.filter((n) => !n.desktop).map(({ to, en, zh, short, shortZh }) => {
        const on = isOn(to, pathname) || (to === '/swap' && (pathname === '/bridge' || pathname === '/send'))
        return (
          <Box key={to} component={NavLink} to={to} aria-current={on ? 'page' : undefined} sx={{ height: 58, display: 'grid', placeItems: 'center', alignContent: 'center', gap: '6px', fontSize: 13, fontWeight: on ? 600 : 400, textDecoration: 'none', color: on ? t.color.text : t.color.textMuted }}>
            <Current on={on}><T en={short ?? en} zh={shortZh ?? zh} /></Current>
          </Box>
        )
      })}
    </Box>
  )
}

export function Footer() {
  const cols: [string, string, [string, string, string][]][] = [
    ['Product', '产品', [['/markets', 'Markets', '市场'], ['/chat', 'AI chat', 'AI 对话'], ['/shares', 'Buy shares', '买股票'], ['/swap', 'Swap', '兑换'], ['/bridge', 'Bridge', '跨链'], ['/send', 'Send', '发送'], ['/markets#cn', 'Chinese companies', '中国公司'], ['/markets#us', 'US companies', '美国公司'], ['/launch', 'Launchpad', '发行平台']]],
    ['Launches', '发行', [['/launch#mine', 'My launches', '我的发行'], ['/launch#verify', 'Check a certificate', '验证证书']]],
    ['Docs', '文档', [['/docs', 'Docs', '文档'], ['/about', 'How it works', '说明'], ['/terms', 'Terms', '条款'], ['/privacy', 'Privacy', '隐私']]],
  ]
  const small = { fontSize: 12, lineHeight: 1.7, color: t.color.textLabel }
  return (
    <Box component="footer" sx={{ mt: 'auto', pt: { xs: 10, md: 14 } }}>
      <Box sx={{ borderTop: `1px solid ${t.color.border}`, background: t.color.panel }}>
        <Box sx={{ px: gutter, pt: { xs: 6, md: 8 }, pb: 5, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) auto' }, gap: { xs: 5, md: 8 } }}>
          <Box>
            <Wordmark size={18} />
            <Typography sx={{ mt: 2.5, fontSize: 14, lineHeight: 1.7, color: t.color.textMuted }}><T en={<>Take a side, or launch your own.<br />China and US companies, one wallet, BNB Chain.</>} zh={<>选边下注，或发行自己的代币。<br />中美公司，一个钱包，尽在 BNB Chain。</>} /></Typography>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', sm: 'repeat(3, auto)' }, columnGap: { xs: 3, sm: 8 }, rowGap: 4 }}>
            {cols.map(([en, zh, items]) => (
              <Box key={en} component="nav" aria-label={tr(en, zh)}>
                <Typography component="h2" sx={{ fontSize: 12, letterSpacing: '.06em', color: t.color.textLabel, mb: 2 }}><T en={en} zh={zh} /></Typography>
                <Box sx={{ display: 'grid', gap: 1.5, justifyItems: 'start' }}>
                  {items.map(([to, e, z]) => <Box key={to} component={Link} to={to} sx={{ fontSize: 14, color: t.color.textSoft, textDecoration: 'none', '&:hover': { color: t.color.text } }}><T en={e} zh={z} /></Box>)}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
        <Box sx={{ mx: gutter, py: 4, borderTop: `1px solid ${t.color.border}` }}>
          <Typography sx={{ ...small, maxWidth: 820 }}><T en="Xenetra is an interface. It never holds your funds and nothing here is investment advice. Markets are perpetual contracts on Aster’s order book, not shares; launches are created by Flap’s contract. Both are independent of Xenetra. Leverage can cost all of your margin. Stock derivatives are not available everywhere. Market data may be delayed." zh="先拓只是一个界面，不持有您的资金，本站内容不构成投资建议。市场为 Aster 订单簿上的永续合约，并非股票；代币由 Flap 合约创建。两者均独立于先拓。杠杆可能让您损失全部保证金。股票衍生品并非在所有地区可用。行情数据可能有延迟。" /></Typography>
          <Typography sx={{ ...small, mt: 1.5, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: t.color.textLabel }}>BNB Smart Chain · Chain ID 56 · <T en="Green = up · Red = down" zh="绿涨 · 红跌" /></Typography>
        </Box>
      </Box>
    </Box>
  )
}

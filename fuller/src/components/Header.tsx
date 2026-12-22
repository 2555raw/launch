// The top bar: mark and name, the sections (a dot marks the one you are on), company search, language,
// and the two actions.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Avatar, Box, Button, InputBase, Typography } from '@mui/material'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BRAND, DARK_PAGES, NIGHT, ZOOM, gutter, t } from '../theme/tokens'
import { corners, Bt, Ct } from '../theme/styles'
import { T, isZh, setLang, tr } from '../lib/i18n'
import { PERP_MARKETS, usePerpStats } from '../lib/aster'
import { Pct } from './ui'
import { Wordmark } from './Logo'
import { WalletButton } from './Wallet'
import { XENETRA } from '../lib/xenetraToken'
import { BookIcon, DocIcon, BridgeIcon, RocketIcon, SearchIcon, SendIcon, ShieldIcon, SwapIcon, WalletIcon } from './icons'

export const NAV = [
  { to: '/chat', en: 'AI chat', zh: 'AI 对话', short: 'AI', shortZh: 'AI' },
  { to: '/shares', en: 'Buy shares', zh: '买股票', short: 'Shares', shortZh: '股票' },
  { to: '/swap', en: 'Swap', zh: '兑换' },
  { to: '/bridge', en: 'Bridge', zh: '跨链', desktop: true },
  { to: '/send', en: 'Send', zh: '发送', desktop: true },
  { to: '/launch', en: 'Launch', zh: '发行' },
  { to: '/about', en: 'How it works', zh: '说明', short: 'About', shortZh: '说明', desktop: true },
] as { to: string; en: string; zh: string; short?: string; shortZh?: string; desktop?: boolean }[]
export const isOn = (to: string, path: string) => path.startsWith(to) || (to === '/launch' && path.startsWith('/token'))
// The page you are on: its row gets a corner mark at each side.
export function Current({ on, children }: { on: boolean; children: ReactNode }) {
  return <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center' }}>{children}{on && <Box component="span" aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', ...cornerMarks(t.color.textSoft) }} />}</Box>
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
      <Box sx={{ ...corners, display: 'flex', alignItems: 'center', gap: 1, width: wide ? 'auto' : 210, height: 36, px: 1.25, borderRadius: '2px', background: t.color.tile, color: t.color.textLabel, '&::before, &::after': { borderColor: t.color.text, opacity: open && hits.length ? 0 : 1 }, '&:focus-within': { background: t.color.chip } }}>
        <SearchIcon size={15} />
        <InputBase inputRef={box} value={q} placeholder={tr('Search companies', '搜索公司')} inputProps={{ 'aria-label': tr('Search companies', '搜索公司'), role: 'combobox', 'aria-expanded': open && !!hits.length, 'aria-controls': 'search-list' }}
          onChange={(e) => { setQ(e.target.value); setI(0); setOpen(true) }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, hits.length - 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)) } else if (e.key === 'Enter' && hits[i]) pick(hits[i].ticker); else if (e.key === 'Escape') box.current?.blur() }}
          sx={{ flex: 1, fontSize: 13, color: t.color.text }} />
        <Box component="kbd" aria-hidden sx={{ fontFamily: 'inherit', fontSize: 11, px: 0.6, borderRadius: '4px', border: `1px solid ${t.color.border}` }}>⌘K</Box>
      </Box>
      {open && hits.length > 0 && (
        <Box id="search-list" role="listbox" sx={{ ...Ct, position: 'absolute', top: 42, left: 0, width: wide ? '100%' : 280, boxSizing: 'border-box', zIndex: 5, p: 0.5, borderRadius: '10px', overflow: 'hidden' }}>
          {!k && <Typography sx={{ px: 1, pt: 0.75, pb: 0.5, fontSize: 11.5, color: t.color.textLabel }}><T en="Moving most today" zh="今日涨跌最大" /></Typography>}
          {hits.map((m, n) => (
            <Box key={m.symbol} role="option" aria-selected={n === i} onMouseDown={() => pick(m.ticker)} onMouseEnter={() => setI(n)} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, height: 36, borderRadius: '7px', cursor: 'pointer', fontSize: 13, background: n === i ? t.color.hover : 'transparent' }}>
              <Avatar src={m.logo} sx={{ width: 20, height: 20, flexShrink: 0, background: '#fff', fontSize: 11 }}>{m.ticker[0]}</Avatar>
              <Box component="span" title={tr(m.name, m.zh)} sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tr(m.name, m.zh)}</Box>
              {(k || !wide) && <Box component="span" sx={{ flexShrink: 0, fontSize: 11.5, color: t.color.textLabel }}>{m.ticker}</Box>}{!k && <Box component="span" sx={{ flexShrink: 0, fontSize: 12, textAlign: 'right' }}><Pct v={stats?.[m.symbol]?.change} /></Box>}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}

// Four corner marks drawn as backgrounds, in place of a border.
function cornerMarks(c: string) {
  const k = '7px', w = '1.5px', g = `linear-gradient(${c}, ${c})`
  return { backgroundImage: Array(8).fill(g).join(','), backgroundRepeat: 'no-repeat', backgroundSize: `${k} ${w},${w} ${k},${k} ${w},${w} ${k},${k} ${w},${w} ${k},${k} ${w},${w} ${k}`, backgroundPosition: 'top left,top left,top right,top right,bottom left,bottom left,bottom right,bottom right' } as const
}
const marks = cornerMarks(t.color.borderStrong)

export function Lang() {
  const opt = (on: boolean) => ({ all: 'unset', cursor: 'pointer', px: 1, height: 26, display: 'grid', placeItems: 'center', borderRadius: '2px', fontSize: 12, fontWeight: 500, color: on ? t.color.onButton : t.color.textMuted, background: on ? t.color.button : 'transparent', '&:focus-visible': { outline: `2px solid ${t.color.accent}` } }) as const
  return (
    <Box role="group" aria-label="Language / 语言" sx={{ ...marks, display: 'flex', gap: 0.25, p: '4px' }}>
      <Box component="button" type="button" lang="zh-CN" aria-pressed={isZh} onClick={() => setLang('zh')} sx={opt(isZh)}>中</Box>
      <Box component="button" type="button" aria-pressed={!isZh} onClick={() => setLang('en')} sx={opt(!isZh)}>EN</Box>
    </Box>
  )
}

// The app pages (markets, trading, launching, docs) use a side menu on wide screens instead of the top bar.
export const isApp = (path: string) => path !== '/'
// The menu is drawn at the chat's size: 292px wide on screen, undoing the page's zoom on wide screens.
const MENU = 292
export const SIDE = Math.round(MENU / ZOOM)

// Recent chats, read from where the chat page keeps them in this browser.
type Saved = { id: string; agent: string; title: string; at: number }
const recent = (): Saved[] => { try { return (JSON.parse(localStorage.getItem('xenetra-chats') ?? '[]') as Saved[]).filter((c) => c.title).slice(0, 4) } catch { return [] } }
const ago = (at: number) => { const m = Math.max(1, Math.round((Date.now() - at) / 6e4)); return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d` }
const label = { px: 1.4, mt: 2, mb: 0.75, fontSize: 11, letterSpacing: '1.6px', textTransform: 'uppercase', color: t.color.textLabel } as const

export function Sidebar() {
  const { pathname, hash } = useLocation()
  const here = pathname + hash
  const [chats] = useState(recent)
  if (!isApp(pathname)) return null
  const tiles: [string, string, string, typeof BookIcon][] = [
    ['/swap', 'Swap', '兑换', SwapIcon], ['/bridge', 'Bridge', '跨链', BridgeIcon], ['/send', 'Send', '发送', SendIcon],
    ['/shares', 'Shares', '股票', WalletIcon], ['/launch', 'Launch', '发行', RocketIcon], ['/quantum', 'Quantum', '量子检测', ShieldIcon],
  ]
  const tag = (a: string) => ({ markets: ['MARKETS', '市场'], launch: ['LAUNCH', '发行'], quantum: ['QUANTUM', '量子'], code: ['CODE', '代码'], writing: ['WRITING', '写作'] } as Record<string, [string, string]>)[a]
  return (
    <Box component="aside" aria-label={tr('Menu', '菜单')} sx={{ ...NIGHT, display: { xs: 'none', md: 'flex' }, flexDirection: 'column', position: 'fixed', zIndex: 21, top: 0, bottom: 0, left: 0, width: MENU, zoom: { md: 1 / ZOOM }, boxSizing: 'border-box', padding: '14px 12px', background: t.color.page, borderRight: `1px solid ${t.color.border}`, overflowY: 'auto' }}>
      <Box component={Link} to="/" aria-label={BRAND.name} sx={{ textDecoration: 'none', px: 1, pt: 0.5, pb: 2 }}><Wordmark size={20} /></Box>
      <Box component={Link} to="/chat" sx={{ ...Bt, display: 'flex', alignItems: 'center', gap: 1.25, height: 40, px: 1.5, borderRadius: '8px', textDecoration: 'none', fontSize: 15 }}><Box component="span" sx={{ fontSize: 20, fontWeight: 400, lineHeight: 1 }}>+</Box><T en="New chat" zh="新对话" /></Box>
      <Box sx={{ mt: 1 }}><CompanySearch wide /></Box>
      {chats.length > 0 && <>
        <Typography component="h2" sx={label}><T en="Recent chats" zh="最近对话" /></Typography>
        {chats.map((c) => { const g = tag(c.agent); return (
          <Box key={c.id} component={Link} to={`/chat#c=${c.id}`} sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 34, px: 1.4, borderRadius: '8px', textDecoration: 'none', fontSize: 14, color: t.color.textSoft, '&:hover': { background: t.color.hover, color: t.color.text } }}>
            <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</Box>
            {g ? <Box component="span" sx={{ flex: 'none', fontSize: 10, letterSpacing: '.6px', color: t.color.accent, border: '1px solid rgba(189,244,255,.3)', borderRadius: '3px', px: 0.6 }}>{tr(...g)}</Box> : <Box component="span" sx={{ flex: 'none', fontSize: 11, color: t.color.textLabel }}>{ago(c.at)}</Box>}
          </Box>
        ) })}
      </>}
      <Typography sx={{ display: 'flex', gap: 0.9, alignItems: 'center', px: 1.4, mt: 1.25, fontSize: 11.5, color: t.color.textLabel }}><Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', background: t.color.up, flex: 'none' }} /><T en="Chats sealed post-quantum, kept in this browser" zh="对话经后量子加密，仅存储在此浏览器" /></Typography>
      <Box sx={{ flex: 1, minHeight: 12 }} />
      <Typography component="h2" sx={label}><T en="Wallet" zh="钱包" /></Typography>
      <Box component="nav" aria-label={tr('Wallet', '钱包')} sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', px: '2px' }}>
        {tiles.map(([to, e, z, Icon]) => {
          const on = here === to || (to === '/launch' && pathname === '/launch' && hash !== '#mine')
          return (
            <Box key={to} component={NavLink} to={to} aria-current={on ? 'page' : undefined} sx={{ position: 'relative', height: 58, borderRadius: '10px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px', textDecoration: 'none', fontSize: 12, textAlign: 'center', lineHeight: 1.1, color: on ? t.color.text : t.color.textSoft, fontWeight: on ? 600 : 400, background: on ? t.color.active : 'rgba(150,205,255,.06)', '&:hover': { background: 'rgba(150,205,255,.12)', color: t.color.text } }}>
              <Box component="span" sx={{ display: 'inline-flex', color: t.color.accent }}><Icon size={17} /></Box><Current on={on}><T en={e} zh={z} /></Current>
            </Box>
          )
        })}
      </Box>
      <TokenCard />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, borderTop: `1px solid ${t.color.border}`, pt: 1, mt: 0.5, '& > button:first-of-type': { flex: 1, justifyContent: 'flex-start' } }}>
        <WalletButton />
        <Box component={NavLink} to="/about" aria-label={tr('How it works', '说明')} title={tr('How it works', '说明')} sx={{ display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: '8px', color: pathname === '/about' ? t.color.text : t.color.textMuted, '&:hover': { background: t.color.hover } }}><BookIcon size={17} /></Box>
        <Box component={NavLink} to="/docs" aria-label={tr('Docs', '文档')} title={tr('Docs', '文档')} sx={{ display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: '8px', color: pathname === '/docs' ? t.color.text : t.color.textMuted, '&:hover': { background: t.color.hover } }}><DocIcon size={17} /></Box>
      </Box>
    </Box>
  )
}

// $XENETRA with corner marks: the contract address and a copy button once it is launched, the token page until then.
function TokenCard() {
  const [done, setDone] = useState(false)
  const c = '#7FB8E6', g = `linear-gradient(${c}, ${c})`
  return (
    <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mt: 1.5, mb: 0.75, mx: '2px', px: 1.5, py: 1.4, background: 'rgba(150,205,255,.05)', backgroundImage: Array(8).fill(g).join(','), backgroundRepeat: 'no-repeat', backgroundSize: '8px 1.5px,1.5px 8px,8px 1.5px,1.5px 8px,8px 1.5px,1.5px 8px,8px 1.5px,1.5px 8px', backgroundPosition: 'top left,top left,top right,top right,bottom left,bottom left,bottom right,bottom right' }}>
      <Box component={Link} to="/xenetra" sx={{ font: '600 13px ui-monospace, Menlo, monospace', letterSpacing: '1.5px', color: t.color.text, textDecoration: 'none' }}>${XENETRA.ticker}</Box>
      {XENETRA.ca
        ? <Box component="button" type="button" onClick={() => { void navigator.clipboard.writeText(XENETRA.ca); setDone(true); setTimeout(() => setDone(false), 1200) }} sx={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 1, fontSize: 12 }}><Box component="code" sx={{ font: '12px ui-monospace, Menlo, monospace', color: t.color.textSoft }}>CA {XENETRA.ca.slice(0, 6)}…{XENETRA.ca.slice(-4)}</Box><Box component="span" sx={{ color: t.color.accent }}>{done ? tr('Copied', '已复制') : tr('Copy', '复制')}</Box></Box>
        : <Box component={Link} to="/xenetra" sx={{ fontSize: 12, color: t.color.accent, textDecoration: 'none' }}><T en="Token page →" zh="代币页面 →" /></Box>}
    </Box>
  )
}

// The site's own ticker, always one click away.
function TickerPill({ wide = false }: { wide?: boolean }) {
  const on = useLocation().pathname === '/xenetra'
  return (
    <Box component={Link} to="/xenetra" aria-current={on ? 'page' : undefined} sx={{ ...corners, display: wide ? 'flex' : { xs: 'none', sm: 'inline-flex' }, alignItems: 'center', justifyContent: wide ? 'space-between' : 'center', gap: 1, mt: wide ? 1.5 : 0, height: wide ? 40 : 36, px: 1.5, textDecoration: 'none', color: t.color.text, fontSize: 13, fontWeight: 700, letterSpacing: '.08em', background: on ? t.color.tile : 'transparent', '&:hover': { background: t.color.tile }, '&:focus-visible': { outline: `2px solid ${t.color.accent}`, outlineOffset: 2 } }}>
      <span>${XENETRA.ticker}</span>
    </Box>
  )
}

export function Header() {
  const { pathname } = useLocation()
  return (
    <Box component="header" sx={{ ...(DARK_PAGES.has(pathname) ? NIGHT : {}), display: isApp(pathname) ? { xs: 'block', md: 'none' } : 'block', position: 'sticky', top: 0, zIndex: 20, background: t.color.page, borderBottom: `1px solid ${t.color.border}` }}>
      <Box sx={{ px: gutter, height: 64, display: 'flex', alignItems: 'center', gap: { xs: 1, md: 5 } }}>
        <Box component={Link} to="/" aria-label={BRAND.name} sx={{ textDecoration: 'none', borderRadius: '4px', '&:focus-visible': { outline: `2px solid ${t.color.accent}`, outlineOffset: 4 } }}><Wordmark size={19} /></Box>
        <Box component="nav" aria-label={tr('Main', '主导航')} sx={{ display: { xs: 'none', md: 'flex' }, gap: 2 }}>
          {NAV.map((n) => {
            const on = isOn(n.to, pathname)
            return (
              <Box key={n.to} component={NavLink} to={n.to} aria-current={on ? 'page' : undefined} sx={{ position: 'relative', display: 'inline-flex', alignItems: 'center', fontSize: 14, fontWeight: on ? 600 : 400, textDecoration: 'none', color: on ? t.color.text : t.color.textMuted, '&:hover': { color: t.color.text }, '&:focus-visible': { outline: `2px solid ${t.color.accent}`, outlineOffset: 4, borderRadius: '4px' } }}>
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
    <Box component="nav" aria-label={tr('Sections', '栏目')} sx={{ ...(DARK_PAGES.has(pathname) ? NIGHT : {}), display: { xs: 'grid', md: 'none' }, gridTemplateColumns: 'repeat(4,1fr)', position: 'fixed', zIndex: 20, insetInline: 0, bottom: 0, pb: 'env(safe-area-inset-bottom,0px)', background: t.color.page, borderTop: `1px solid ${t.color.border}` }}>
      {NAV.filter((n) => !n.desktop).map(({ to, en, zh, short, shortZh }) => {
        const on = isOn(to, pathname) || (to === '/swap' && (pathname === '/bridge' || pathname === '/send'))
        return (
          <Box key={to} component={NavLink} to={to} aria-current={on ? 'page' : undefined} sx={{ position: 'relative', height: 58, display: 'grid', placeItems: 'center', alignContent: 'center', gap: '6px', fontSize: 13, fontWeight: on ? 600 : 400, textDecoration: 'none', color: on ? t.color.text : t.color.textMuted }}>
            <Current on={on}><T en={short ?? en} zh={shortZh ?? zh} /></Current>
          </Box>
        )
      })}
    </Box>
  )
}

export function Footer() {
  const cols: [string, string, [string, string, string][]][] = [
    ['Product', '产品', [['/chat', 'AI chat', 'AI 对话'], ['/quantum', 'Quantum check', '量子检测'], ['/shares', 'Buy shares', '买股票'], ['/swap', 'Swap', '兑换'], ['/bridge', 'Bridge', '跨链'], ['/send', 'Send', '发送'], ['/launch', 'Launchpad', '发行平台']]],
    ['Launches', '发行', [['/launch#mine', 'My launches', '我的发行'], ['/launch#verify', 'Check a certificate', '验证证书']]],
    ['Docs', '文档', [['/docs', 'Docs', '文档'], ['/about', 'How it works', '说明'], ['/terms', 'Terms', '条款'], ['/privacy', 'Privacy', '隐私']]],
  ]
  const own = (to: string) => (to === '/terms' || to === '/privacy' ? { target: '_blank', rel: 'noopener' } : {})
  const small = { fontSize: 12, lineHeight: 1.7, color: t.color.textLabel }
  return (
    <Box component="footer" sx={{ mt: 'auto', pt: { xs: 10, md: 14 } }}>
      <Box sx={{ borderTop: `1px solid ${t.color.border}`, background: t.color.panel }}>
        <Box sx={{ px: gutter, pt: { xs: 6, md: 8 }, pb: 5, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) auto' }, gap: { xs: 5, md: 8 } }}>
          <Box>
            <Wordmark size={18} />
            <Typography sx={{ mt: 2.5, fontSize: 14, lineHeight: 1.7, color: t.color.textMuted }}><T en={<>A private AI chat, sealed post-quantum.<br />Swap, bridge and launch, all on BNB Chain.</>} zh={<>私密 AI 对话，抗量子加密封存。<br />兑换、跨链与发行，尽在 BNB Chain。</>} /></Typography>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', sm: 'repeat(3, auto)' }, columnGap: { xs: 3, sm: 8 }, rowGap: 4 }}>
            {cols.map(([en, zh, items]) => (
              <Box key={en} component="nav" aria-label={tr(en, zh)}>
                <Typography component="h2" sx={{ fontSize: 12, letterSpacing: '.06em', color: t.color.textLabel, mb: 2 }}><T en={en} zh={zh} /></Typography>
                <Box sx={{ display: 'grid', gap: 1.5, justifyItems: 'start' }}>
                  {items.map(([to, e, z]) => <Box key={to} component={Link} to={to} {...own(to)} sx={{ fontSize: 14, color: t.color.textSoft, textDecoration: 'none', '&:hover': { color: t.color.text } }}><T en={e} zh={z} /></Box>)}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
        <Box sx={{ mx: gutter, py: 4, borderTop: `1px solid ${t.color.border}` }}>
          <Typography sx={{ ...small, maxWidth: 820 }}><T en="Xenetra is an interface. It never holds your funds and nothing here is investment advice. Share tokens are issued by Ondo Global Markets and launches are created by Flap’s contract; both are independent of Xenetra. Share tokens are not available everywhere. Market data may be delayed." zh="先拓只是一个界面，不持有您的资金，本站内容不构成投资建议。股票代币由 Ondo Global Markets 发行，新代币由 Flap 合约创建，两者均独立于先拓。股票代币并非在所有地区可用。行情数据可能有延迟。" /></Typography>
          <Typography sx={{ ...small, mt: 1.5, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: t.color.textLabel }}>BNB Smart Chain · Chain ID 56 · <T en="Green = up · Red = down" zh="绿涨 · 红跌" /></Typography>
        </Box>
      </Box>
    </Box>
  )
}

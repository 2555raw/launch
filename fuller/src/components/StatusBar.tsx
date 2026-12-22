// The bar along the bottom of every app page: BNB and five companies, then Live, install, Flap and the site's links.
import { useState, type ReactNode } from 'react'
import { Avatar, Box, Popover } from '@mui/material'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { NIGHT, t } from '../theme/tokens'
import { Ct } from '../theme/styles'
import { T, tr } from '../lib/i18n'
import { marketOf, usePerpStats } from '../lib/aster'
import { price } from '../lib/perpFormat'
import { install, isIos, useInstall } from '../lib/install'
import { DownloadIcon } from './icons'
import { Lang, SIDE, isApp } from './Header'

export const BAR = 38
const num = { fontVariantNumeric: 'tabular-nums' } as const
// The Chinese companies shown in the bar.
const PICKS = ['BABA', 'TENCENT', 'XIAOMI', 'POPMART', 'FUTU'].map((k) => marketOf(k)!).filter(Boolean)

const compact = (v: number) => `$${Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(v)}`
const Chg = ({ v }: { v?: number }) => v == null ? null : (
  <Box component="span" sx={{ color: v >= 0 ? t.color.up : t.color.red, whiteSpace: 'nowrap' }}>{v >= 0 ? '▲' : '▼'} {Math.abs(v).toFixed(2)}%</Box>
)

function useBnb() {
  return useQuery({
    queryKey: ['bnb-24h'], refetchInterval: 15_000, staleTime: 10_000, retry: 1,
    queryFn: async () => {
      const d = (await (await fetch('https://fapi.asterdex.com/fapi/v1/ticker/24hr?symbol=BNBUSDT')).json()) as { lastPrice: string; priceChangePercent: string; quoteVolume: string }
      // An error answer (rate limit, maintenance) has no prices: keep the last good ones instead of showing NaN.
      const out = { price: +d.lastPrice, change: +d.priceChangePercent, volume: +d.quoteVolume }
      if (!Object.values(out).every(Number.isFinite)) throw new Error('no BNB price')
      return out
    },
  })
}

const iconBtn = { all: 'unset', cursor: 'pointer', position: 'relative', display: 'grid', placeItems: 'center', width: 28, height: 28, borderRadius: '7px', color: t.color.textMuted, '&:hover': { color: t.color.text, background: t.color.hover }, '&:focus-visible': { outline: `2px solid ${t.color.accent}` } } as const
const link = { color: t.color.textMuted, textDecoration: 'none', fontSize: 12, '&:hover': { color: t.color.text }, '&[aria-current="page"]': { color: t.color.text, fontWeight: 600 } } as const

function Pop({ el, onClose, title, children }: { el: HTMLElement | null; onClose: () => void; title: ReactNode; children: ReactNode }) {
  return (
    <Popover open={!!el} anchorEl={el} onClose={onClose} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      slotProps={{ paper: { sx: { ...Ct, width: 320, mb: 1, p: 2 } } }}>
      <Box sx={{ fontSize: 15, fontWeight: 600, mb: 1 }}>{title}</Box>
      {children}
    </Popover>
  )
}

function InstallButton() {
  const state = useInstall()
  const [el, setEl] = useState<HTMLElement | null>(null)
  return (
    <>
      <Box component="button" type="button" aria-label={tr('Install the app', '安装应用')} title={tr('Install the app', '安装应用')} sx={iconBtn}
        onClick={async (e) => { const at = e.currentTarget; if (!(await install())) setEl(at) }}>
        <DownloadIcon size={16} />
      </Box>
      <Pop el={el} onClose={() => setEl(null)} title={<T en="Install Xenetra" zh="安装先拓" />}>
        <Box sx={{ fontSize: 13, lineHeight: 1.6, color: t.color.textSoft }}>
          {state === 'installed' ? <T en="Xenetra is installed on this device. Open it from your home screen or apps." zh="先拓已安装在此设备上。可从主屏幕或应用列表打开。" />
            : isIos() ? <T en="In Safari, tap Share, then Add to Home Screen." zh="在 Safari 中点击“分享”，然后选择“添加到主屏幕”。" />
            : <T en="Open your browser’s menu and choose Install Xenetra, or Add to Home screen on a phone." zh="打开浏览器菜单，选择“安装先拓”；手机上选择“添加到主屏幕”。" />}
        </Box>
      </Pop>
    </>
  )
}

export function StatusBar() {
  const { pathname } = useLocation()
  const stats = usePerpStats().data
  const bnb = useBnb().data
  if (!isApp(pathname)) return null
  const seg = { display: 'inline-flex', alignItems: 'center', gap: 0.75, flexShrink: 0, whiteSpace: 'nowrap', color: t.color.text, textDecoration: 'none', ...num } as const
  return (
    <Box component="footer" aria-label={tr('Market bar', '行情栏')} sx={{ ...NIGHT, display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 2.5, position: 'fixed', zIndex: 20, left: SIDE, right: 0, bottom: 0, height: BAR, px: 2, background: t.color.page, borderTop: `1px solid ${t.color.border}`, fontSize: 12 }}>
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 2.5, overflow: 'hidden', flexWrap: 'wrap', height: BAR, rowGap: '20px' }}>
        <Box sx={{ ...seg, height: BAR }}>
          <Box component="img" src="/logos/bnb.svg" alt="" sx={{ width: 16, height: 16 }} />
          <b>BNB</b>
          <span>{bnb ? `$${bnb.price.toFixed(2)}` : '-'}</span>
          <Chg v={bnb?.change} />
          {bnb && <Box component="span" sx={{ color: t.color.textLabel }}>Vol {compact(bnb.volume)}</Box>}
        </Box>
        {PICKS.map((m) => {
          const s = stats?.[m.symbol]
          return (
            <Box key={m.symbol} component={Link} to={`/trade/${m.ticker}`} sx={{ ...seg, height: BAR, '&:hover b': { textDecoration: 'underline' } }}>
              <Avatar src={m.logo} alt="" sx={{ width: 16, height: 16, background: '#fff' }}>{m.ticker[0]}</Avatar>
              <b>{m.ticker}</b>
              <span>{s ? `$${price(s.mark)}` : '-'}</span>
              <Chg v={s?.change} />
            </Box>
          )
        })}
      </Box>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, color: t.color.up, fontWeight: 600, mr: 0.75 }}>
          <Box component="span" aria-hidden sx={{ width: 7, height: 7, borderRadius: '50%', background: t.color.up }} /><T en="Live" zh="实时" />
        </Box>
        <InstallButton />
        <Box component="a" href="https://flap.sh" target="_blank" rel="noopener noreferrer" aria-label={tr('Flap, where launches trade', 'Flap：发行代币的交易平台')} title="Flap" sx={iconBtn}>
          <Box component="img" src="/logos/flap.png" alt="" sx={{ width: 16, height: 16, filter: 'brightness(0) invert(1)' }} />
        </Box>
      </Box>
      <Box component="nav" aria-label={tr('Site', '网站')} sx={{ display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
        {([['/privacy', 'Privacy', '隐私'], ['/terms', 'Terms', '条款'], ['/docs', 'Docs', '文档']] as const).map(([to, en, zh]) => (
          <Box key={to} component={Link} to={to} {...(to !== '/docs' && { target: '_blank', rel: 'noopener' })} aria-current={pathname === to ? 'page' : undefined} sx={link}>{tr(en, zh)}</Box>
        ))}
        <Lang />
      </Box>
    </Box>
  )
}

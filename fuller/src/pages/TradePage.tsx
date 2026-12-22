// One Chinese company: its chart and price, and what you can do with it here: buy its share token, or launch a token paired with it.
import { useState, type ReactNode } from 'react'
import { Avatar, Box, Button, Menu, MenuItem, Typography } from '@mui/material'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { gutter, t } from '../theme/tokens'
import { Bt, Ct, Lt } from '../theme/styles'
import { Panel, Pct } from '../components/ui'
import { T, tr } from '../lib/i18n'
import { ChevronDownIcon } from '../components/icons'
import { ChartPanel } from '../components/ChartPanel'
import { SwapDialog } from '../components/SwapDialog'
import { price, usd2 } from '../lib/perpFormat'
import { SPOT, type SpotToken } from '../lib/spot'
import { PERP_MARKETS, marketOf, usePerpCandles, usePerpStats, type PerpMarket } from '../lib/aster'

const num = { fontVariantNumeric: 'tabular-nums' } as const

function MarketPicker({ m }: { m: PerpMarket }) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  const go = useNavigate()
  const { data } = usePerpStats()
  return (
    <>
      <Button onClick={(e) => setEl(e.currentTarget)} aria-haspopup="menu" sx={{ color: t.color.text, textTransform: 'none', gap: 1.25, px: 1, ml: -1, borderRadius: t.radius.input }}>
        <Avatar src={m.logo} alt="" sx={{ width: 26, height: 26, background: '#fff', color: '#111', border: `1px solid ${t.color.border}` }}>{m.ticker[0]}</Avatar>
        <Typography component="h1" sx={{ fontSize: 15, fontWeight: 600 }}><T en={m.name} zh={m.zh} /> <Box component="span" sx={{ fontWeight: 400, color: t.color.textMuted }}>{m.ticker}</Box></Typography>
        <ChevronDownIcon size={14} />
      </Button>
      <Menu anchorEl={el} open={!!el} onClose={() => setEl(null)} slotProps={{ paper: { sx: { ...Ct, width: { xs: 'calc(100vw - 32px)', sm: 300 }, maxHeight: 460 } as object }, list: { sx: { display: 'grid', gridTemplateColumns: '1fr', p: 1, alignItems: 'start' } } }}>
        {(['cn'] as const).map((r) => (
          <Box key={r} component="li" sx={{ listStyle: 'none', minWidth: 0 }}>
            <Typography sx={{ px: 1.5, py: 1, fontSize: 12, color: t.color.textLabel }}><T en="Chinese companies" zh="中国公司" /></Typography>
            {PERP_MARKETS.filter((x) => x.region === r).map((x) => (
              <MenuItem key={x.symbol} component="div" selected={x.symbol === m.symbol} onClick={() => { setEl(null); go(`/trade/${x.ticker}`) }} sx={{ borderRadius: '8px', gap: 1, px: 1.5, fontSize: 14, minHeight: 40 }}>
                <Avatar src={x.logo} alt="" sx={{ width: 22, height: 22, background: '#fff', color: '#111', fontSize: 11 }}>{x.ticker[0]}</Avatar>
                <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}><T en={x.name} zh={x.zh} /></Box>
                <Box component="span" sx={{ ...num, fontSize: 13, color: t.color.textMuted, display: { xs: 'none', sm: 'inline' } }}>{data?.[x.symbol] ? price(data[x.symbol].mark) : ''}</Box>
              </MenuItem>
            ))}
          </Box>
        ))}
      </Menu>
    </>
  )
}

// A tiny line of the last day's closes, for the trade card.

// A tiny line of the last day's closes, for the trade card.
function Spark({ bars, up }: { bars: { close: number }[]; up: boolean }) {
  if (bars.length < 2) return <Box sx={{ width: 120, height: 36 }} />
  const c = bars.map((b) => b.close), lo = Math.min(...c), hi = Math.max(...c), span = hi - lo || 1
  const pts = c.map((v, i) => `${((i / (c.length - 1)) * 120).toFixed(1)},${(34 - ((v - lo) / span) * 32).toFixed(1)}`).join(' ')
  return <svg width="120" height="36" viewBox="0 0 120 36" aria-hidden><polyline points={pts} fill="none" stroke={up ? 'var(--c-up)' : 'var(--c-red)'} strokeWidth="1.6" strokeLinejoin="round" /></svg>
}

// Price, today's range, and the actions this site offers for the company.
function Side({ m }: { m: PerpMarket }) {
  const s = usePerpStats().data?.[m.symbol]
  const day = usePerpCandles(m.symbol, '5m', 288).data ?? []
  const lo = day.length ? Math.min(...day.map((b) => b.low)) : undefined, hi = day.length ? Math.max(...day.map((b) => b.high)) : undefined
  const at = s && lo != null && hi != null && hi > lo ? Math.min(1, Math.max(0, (s.mark - lo) / (hi - lo))) : 0.5
  const small = { ...num, fontSize: 12, color: t.color.textLabel }
  const spot = SPOT.find((x) => x.m.symbol === m.symbol)
  const [open, setOpen] = useState<{ s: SpotToken; side: 'buy' | 'sell' } | null>(null)
  const name = tr(m.name, m.zh)
  return (
    <Panel sx={{ p: 2, display: 'grid', gap: 1.75, alignSelf: 'start' }}>
      <Box sx={{ display: 'grid', gap: 1.25, pb: 1.75, borderBottom: `1px solid ${t.color.border}` }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Avatar src={m.logo} sx={{ width: 30, height: 30, background: '#fff', border: `1px solid ${t.color.border}` }}>{m.ticker[0]}</Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{name}</Typography>
            <Typography sx={{ ...num, fontSize: 13 }}>{s ? price(s.mark) : '-'} <Pct v={s?.change} /></Typography>
          </Box>
          <Spark bars={day} up={(s?.change ?? 0) >= 0} />
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'auto auto minmax(0,1fr) auto', alignItems: 'center', columnGap: 1, ...small }}>
          <T en="Day" zh="日内" /><span>{lo != null ? price(lo) : '-'}</span>
          <Box role="img" aria-label={tr('Price within today’s range', '当前价格在日内区间的位置')} sx={{ position: 'relative', height: 2, background: t.color.chip, borderRadius: 1 }}><Box sx={{ position: 'absolute', top: -3, left: `calc(${at * 100}% - 4px)`, width: 8, height: 8, borderRadius: '50%', background: t.color.text }} /></Box>
          <span>{hi != null ? price(hi) : '-'}</span>
        </Box>
      </Box>
      {spot ? (
        <Box sx={{ display: 'grid', gap: 1 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 600 }}><T en="Buy the share" zh="买入股票代币" /></Typography>
          <Typography sx={{ fontSize: 13, lineHeight: 1.6, color: t.color.textMuted }}><T en={`${spot.symbol} tracks one ${m.name} share. Issued by Ondo Global Markets, bought with USDT and held in your own wallet on BNB Chain.`} zh={`${spot.symbol} 对应一股${m.zh}股票，由 Ondo Global Markets 发行，用 USDT 买入并存放在您自己的 BNB Chain 钱包。`} /></Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mt: 0.5 }}>
            <Button onClick={() => setOpen({ s: spot, side: 'buy' })} sx={{ ...Bt, height: 42 } as object}><T en="Buy" zh="买入" /></Button>
            <Button onClick={() => setOpen({ s: spot, side: 'sell' })} sx={{ ...Lt, height: 42 } as object}><T en="Sell" zh="卖出" /></Button>
          </Box>
        </Box>
      ) : (
        <Box sx={{ display: 'grid', gap: 1 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 600 }}><T en="No share token yet" zh="暂无股票代币" /></Typography>
          <Typography sx={{ fontSize: 13, lineHeight: 1.6, color: t.color.textMuted }}><T en={`${m.name} has no share token on BNB Chain yet. When one is issued you will be able to buy it here.`} zh={`${m.zh}目前在 BNB Chain 上还没有股票代币。一旦发行，您即可在这里买入。`} /></Typography>
        </Box>
      )}
      <Box sx={{ display: 'grid', gap: 1, pt: 1.75, borderTop: `1px solid ${t.color.border}` }}>
        <Button component={Link} to={`/launch?company=${m.ticker}`} sx={{ ...(spot ? Lt : Bt), height: 42 } as object}><T en={`Launch a token paired with ${m.name}`} zh={`发行与${m.zh}关联的代币`} /></Button>
        <Button component={Link} to="/chat" sx={{ ...Lt, height: 42 } as object}><T en={`Ask the AI about ${m.name}`} zh={`向 AI 询问${m.zh}`} /></Button>
      </Box>
      {open && <SwapDialog key={`${open.s.token}-${open.side}`} s={open.s} side={open.side} onClose={() => setOpen(null)} />}
    </Panel>
  )
}

// Today's biggest moves across every market, as chips above the trade card.
function Movers({ m }: { m: PerpMarket }) {
  const { data } = usePerpStats()
  const list = PERP_MARKETS.filter((x) => x.symbol !== m.symbol && data?.[x.symbol]?.change != null).sort((a, b) => Math.abs(data![b.symbol].change!) - Math.abs(data![a.symbol].change!)).slice(0, 6)
  return (
    <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto', pb: 0.5, scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
      {list.map((x) => (
        <Box key={x.symbol} component={Link} to={`/trade/${x.ticker}`} sx={{ ...num, flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 0.75, height: 34, px: 1.25, borderRadius: '8px', border: `1px solid ${t.color.border}`, color: t.color.text, textDecoration: 'none', fontSize: 13, fontWeight: 600, '&:hover': { background: t.color.hover } }}>
          <Avatar src={x.logo} sx={{ width: 18, height: 18, background: '#fff' }}>{x.ticker[0]}</Avatar>{x.ticker} <Pct v={data?.[x.symbol]?.change} digits={1} />
        </Box>
      ))}
    </Box>
  )
}

export default function TradePage() {
  const { ticker } = useParams()
  const m = marketOf(ticker)
  const s = usePerpStats().data?.[m?.symbol ?? '']
  if (!m) return <Navigate to="/markets" replace />
  const meta = (label: string, value: ReactNode) => <span>{label} <Box component="b" sx={{ color: t.color.text, fontWeight: 500 }}>{value}</Box></span>
  return (
    <Box sx={{ maxWidth: 1560, mx: 'auto', px: { xs: gutter.xs, sm: gutter.sm, lg: '32px' }, pt: { xs: 2, md: 3 }, pb: 4 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) 360px' }, columnGap: 4, rowGap: 2.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <MarketPicker m={m} />
          <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 1.5, mt: 0.5 }}>
            <Typography sx={{ ...num, fontSize: { xs: 34, md: 44 }, fontWeight: 600, letterSpacing: '-0.035em', lineHeight: 1.1 }}>{s ? price(s.mark) : '-'}</Typography>
            <Typography component="span" sx={{ ...num, fontSize: 15 }}><Pct v={s?.change} /> <Box component="span" sx={{ color: t.color.textMuted }}>24h</Box></Typography>
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.75, mb: 2.5 }}>
            {PERP_MARKETS.filter((x) => x.symbol !== m.symbol).slice(0, 4).map((x) => (
              <Box key={x.symbol} component={Link} to={`/trade/${x.ticker}`} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, height: 32, px: 1.25, borderRadius: '8px', background: t.color.tile, color: t.color.text, textDecoration: 'none', fontSize: 13, fontWeight: 600, '&:hover': { background: t.color.chip } }}>
                <Avatar src={x.logo} sx={{ width: 18, height: 18, background: '#fff' }}>{x.ticker[0]}</Avatar>{x.ticker}
              </Box>
            ))}
            <Box sx={{ ...num, display: 'flex', flexWrap: 'wrap', columnGap: 2, fontSize: 12, color: t.color.textMuted, ml: { lg: 'auto' } }}>
              {meta(tr('24h volume', '24小时成交额'), s?.volume != null ? usd2(s.volume) : '-')}
            </Box>
          </Box>
          <ChartPanel m={m} />
        </Box>
        <Box sx={{ display: 'grid', gap: 1.5, alignContent: 'start' }}>
          <Movers m={m} />
          <Side m={m} />
        </Box>
      </Box>
      <Typography sx={{ mt: 2, fontSize: 12, color: t.color.textMuted, maxWidth: 820 }}>
        <T en="Price is a reference from Aster’s market data and may be delayed. Nothing here is investment advice." zh="价格为来自 Aster 行情数据的参考价，可能有延迟。本站内容不构成投资建议。" />
      </Typography>
    </Box>
  )
}

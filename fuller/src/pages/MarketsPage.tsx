// Long and short: every stock market, in two blocks, Chinese companies and US companies.
import { useEffect, useState } from 'react'
import { Avatar, Box, Typography } from '@mui/material'
import { Link, useLocation } from 'react-router-dom'
import { t } from '../theme/tokens'
import { Page, PageHero, Panel, Pct, Search } from '../components/ui'
import { T, tr } from '../lib/i18n'
import { PERP_MARKETS, usePerpStats, type PerpMarket, type PerpStat, type Region } from '../lib/aster'
import { price, compact } from '../lib/perpFormat'
import { Sk } from '../components/Skeleton'

const num = { fontVariantNumeric: 'tabular-nums' } as const

function MarketRow({ m, s, loading }: { m: PerpMarket; s?: PerpStat; loading: boolean }) {
  return (
    <Box component={Link} to={`/trade/${m.ticker}`} sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr) 92px 70px', sm: 'minmax(0,1fr) 96px 72px 84px' }, alignItems: 'center', gap: 1, px: { xs: 2, md: 2.5 }, py: 1.5, textDecoration: 'none', color: t.color.text, borderTop: `1px solid ${t.color.border}`, transition: `background ${t.motion.fast}`, '&:hover, &:focus-visible': { background: t.color.panelHover, outline: 'none' } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        <Avatar src={m.logo} alt="" sx={{ width: 34, height: 34, background: '#fff', color: '#111', fontSize: 14 }}>{m.ticker[0]}</Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 15, fontWeight: 600 }}><T en={m.name} zh={m.zh} /></Typography>
          <Typography sx={{ fontSize: 12, color: t.color.textMuted }}>{m.ticker}</Typography>
        </Box>
      </Box>
      <Typography component="span" sx={{ ...num, textAlign: 'right', fontSize: 14, fontWeight: 500 }}>{s ? price(s.mark) : loading ? <Sk w={60} /> : '-'}</Typography>
      <Box sx={{ ...num, textAlign: 'right', fontSize: 14 }}>{s ? <Pct v={s.change} /> : loading ? <Sk w={44} /> : '-'}</Box>
      <Typography component="span" sx={{ ...num, textAlign: 'right', fontSize: 13, color: t.color.textMuted, display: { xs: 'none', sm: 'block' } }}>{s?.volume != null ? compact(s.volume) : '-'}</Typography>
    </Box>
  )
}

export function MarketBlock({ region, q = '', limit = 99 }: { region: Region; q?: string; limit?: number }) {
  const { data, isLoading } = usePerpStats()
  const k = q.trim().toLowerCase()
  const rows = PERP_MARKETS.filter((m) => m.region === region && (!k || `${m.ticker} ${m.name} ${m.zh}`.toLowerCase().includes(k))).slice(0, limit)
  const head = { fontSize: 12, color: t.color.textLabel, textAlign: 'right' } as const
  return (
    <Panel sx={{ overflow: 'hidden', alignSelf: 'start' }}>
      <Box component="section" id={region} sx={{ scrollMarginTop: 80 }} aria-label={region === 'cn' ? 'Chinese companies' : 'US companies'}>
        <Box sx={{ px: { xs: 2, md: 2.5 }, pt: 2.5, pb: 2 }}>
          <Typography component="h2" sx={{ fontSize: 22, fontWeight: 500, letterSpacing: '-0.03em' }}>{region === 'cn' ? <T en="Chinese companies" zh="中国公司" /> : <T en="US companies" zh="美国公司" />}</Typography>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr) 92px 70px', sm: 'minmax(0,1fr) 96px 72px 84px' }, gap: 1, px: { xs: 2, md: 2.5 }, pb: 1 }}>
          <Typography sx={{ ...head, textAlign: 'left' }}><T en="Company" zh="公司" /></Typography>
          <Typography sx={head}><T en="Mark price" zh="标记价格" /></Typography>
          <Typography sx={head}>24h</Typography>
          <Typography sx={{ ...head, display: { xs: 'none', sm: 'block' } }}><T en="Volume" zh="成交额" /></Typography>
        </Box>
        {rows.map((m) => <MarketRow key={m.symbol} m={m} s={data?.[m.symbol]} loading={isLoading} />)}
        {!rows.length && <Typography sx={{ px: 2.5, py: 3, fontSize: 14, color: t.color.textMuted, borderTop: `1px solid ${t.color.border}` }}><T en="No company here matches your search." zh="没有匹配的公司。" /></Typography>}
      </Box>
    </Panel>
  )
}

export default function MarketsPage() {
  const [q, setQ] = useState('')
  const { hash } = useLocation()
  // From the menu, “Chinese companies” and “US companies” show only that block.
  const only = hash === '#cn' ? 'cn' : hash === '#us' ? 'us' : null
  useEffect(() => { window.scrollTo(0, 0) }, [only])
  const stats = usePerpStats()
  return (
    <Page>
      <PageHero
        title={only === 'cn' ? <T en="Long or short Chinese companies" zh="做多或做空中国公司" /> : only === 'us' ? <T en="Long or short US companies" zh="做多或做空美国公司" /> : <T en="Go long or short on China and the US" zh="做多或做空中美公司" />}
        lead={<T en="Trade the price of a company up or down with USDT from BNB Chain. Orders fill on Aster’s order book." zh="用 BNB Chain 上的 USDT 交易公司股价的涨跌。订单在 Aster 订单簿成交。" />}
      />
      <Search value={q} onChange={setQ} placeholder={tr('Company or ticker', '公司或代码')} />
      {stats.isError && <Typography role="alert" sx={{ mt: 2, fontSize: 14, color: t.color.red }}><T en="Prices are not loading right now. Trying again every few seconds." zh="暂时无法加载价格，正在重试。" /></Typography>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: only ? 'minmax(0,1fr)' : 'repeat(2, minmax(0,1fr))' }, gap: 2.5, mt: 3 }}>
        {only !== 'us' && <MarketBlock region="cn" q={q} />}
        {only !== 'cn' && <MarketBlock region="us" q={q} />}
      </Box>
      <Typography sx={{ mt: 3, fontSize: 13, color: t.color.textMuted, maxWidth: 760 }}>
        <T en="These are perpetual contracts, not shares: no ownership, votes or dividends. With leverage you can lose all of your margin. Not available everywhere; check the rules where you live." zh="这些是永续合约，不是股票：不含所有权、投票权或股息。使用杠杆可能损失全部保证金。部分地区不可用，请了解当地规定。" />
      </Typography>
    </Page>
  )
}

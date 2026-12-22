// A strip of the latest buys across every market, on every page. Aster's public trades: the recent ones when the
// page opens, then live over its websocket. A buy is a trade where the taker bought.
import { useEffect, useState } from 'react'
import { Avatar, Box } from '@mui/material'
import { Link } from 'react-router-dom'
import { t } from '../theme/tokens'
import { T, tr } from '../lib/i18n'
import { marketOf } from '../lib/aster'
import { useLiveBuys } from '../lib/liveBuys'
import { price } from '../lib/perpFormat'
import { ago } from '../lib/time'

export function LiveBuys() {
  const buys = useLiveBuys().slice(0, 40)
  // Re-render every few seconds so the "ago" labels move.
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(i) }, [])
  return (
    <Box role="region" aria-label={tr('Latest buys', '最新买入')} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, height: 40, px: { xs: 2, md: 3 }, borderBottom: `1px solid ${t.color.border}`, background: t.color.page, overflow: 'hidden' }}>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, flexShrink: 0, fontSize: 12, fontWeight: 600, color: t.color.text }}>
        <Box component="span" aria-hidden sx={{ width: 7, height: 7, borderRadius: '50%', background: t.color.up, animation: 'pulse 1.6s ease-in-out infinite', '@keyframes pulse': { '50%': { opacity: 0.3 } }, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }} />
        <T en="Live buys" zh="实时买入" />
      </Box>
      <Box component="ol" aria-live="off" sx={{ display: 'flex', gap: 1, m: 0, p: 0, listStyle: 'none', overflow: 'hidden', maskImage: 'linear-gradient(90deg, #000 85%, transparent)' }}>
        {buys.length === 0 && <Box component="li" sx={{ fontSize: 12, color: t.color.textLabel }}><T en="Waiting for the first buy…" zh="等待第一笔买入…" /></Box>}
        {buys.map((b) => {
          const m = marketOf(b.symbol)
          if (!m) return null
          return (
            <Box component="li" key={b.id} sx={{ flexShrink: 0, animation: 'slidein .35s ease-out', '@keyframes slidein': { from: { opacity: 0, transform: 'translateX(-8px)' } }, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
              <Box component={Link} to={`/trade/${m.ticker}`} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, height: 26, px: 1, borderRadius: '7px', background: t.color.tile, color: t.color.text, textDecoration: 'none', fontSize: 12, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', '&:hover': { background: t.color.chip } }}>
                <Avatar src={m.logo} alt="" sx={{ width: 16, height: 16, background: '#fff' }}>{m.ticker[0]}</Avatar>
                <Box component="span" sx={{ color: t.color.up, fontWeight: 600 }}><T en="Buy" zh="买入" /></Box>
                <b>{m.ticker}</b>
                <span>${b.usd.toLocaleString('en-US', { maximumFractionDigits: b.usd < 100 ? 2 : 0 })}</span>
                <Box component="span" sx={{ color: t.color.textLabel }}>@ {price(b.price)} · {ago(b.time)}</Box>
              </Box>
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}

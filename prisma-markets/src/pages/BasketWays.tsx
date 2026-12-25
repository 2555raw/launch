import type { ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { BRAND, fonts, t } from '../theme/tokens'
import { useBaskets, type Basket } from '../lib/api'
import { MARK_SRC } from '../components/Logo'

// Three cards, each a small window of real basket data over a blue pixel field.
const BLUES = ['#060606', '#0A1440', '#0F2A9C', '#1346E7', '#3B66F0', '#5A8AF5', '#9DB4FF']

function PixelField({ seed }: { seed: number }) {
  const cols = 22
  const rows = 14
  let s = seed * 9301 + 49297
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  const cells: ReactNode[] = []
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const d = (x / cols) * 0.55 + (1 - y / rows) * 0.45
      const i = Math.max(0, Math.min(BLUES.length - 1, Math.round(d * (BLUES.length - 1) + (rnd() - 0.5) * 2.2)))
      cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={BLUES[i]} />)
    }
  return (
    <Box component="svg" viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" aria-hidden sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}>
      {cells}
    </Box>
  )
}

const code = { fontFamily: fonts.code, fontSize: 13, lineHeight: '24px' } as const
const C = { key: '#9DB4FF', num: '#5A8AF5', dim: 'rgba(255,255,255,.4)', text: '#fff' }

function Window({ title, badge, children }: { title: string; badge?: string; children: ReactNode }) {
  return (
    <Box sx={{ position: 'absolute', left: '9%', right: 0, top: '12%', bottom: 0, borderRadius: '8px 0 0 0', background: '#0A0A0A', border: '1px solid rgba(255,255,255,.12)', borderRight: 0, borderBottom: 0, overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.25, borderBottom: '1px solid rgba(255,255,255,.08)' }}>
        <Typography sx={{ ...code, color: C.text }}>{title}</Typography>
        {badge && <Box sx={{ ...code, fontSize: 11, lineHeight: '18px', px: 0.75, borderRadius: '4px', color: C.key, border: '1px solid rgba(157,180,255,.4)', background: 'rgba(19,70,231,.18)' }}>{badge}</Box>}
      </Box>
      <Box sx={{ py: 1 }}>{children}</Box>
    </Box>
  )
}

function Ln({ n, active, children }: { n?: number; active?: boolean; children: ReactNode }) {
  return (
    <Box sx={{ ...code, display: 'flex', gap: 1.5, px: 2, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', background: active ? 'rgba(19,70,231,.16)' : 'transparent', boxShadow: active ? `inset 2px 0 0 ${C.num}` : 'none' }}>
      {n != null && <Box component="span" sx={{ color: C.dim, minWidth: 10 }}>{n}</Box>}
      <span>{children}</span>
    </Box>
  )
}

function Note({ title, body }: { title: string; body: string }) {
  return (
    <Box sx={{ mx: 2, mt: 1.5, p: 1.5, borderRadius: '6px', border: '1px solid rgba(255,255,255,.1)', background: '#111' }}>
      <Typography sx={{ fontSize: 12, fontWeight: 600, color: C.text }}>{title}</Typography>
      <Typography sx={{ fontSize: 12, color: 'rgba(255,255,255,.6)', mt: 0.5 }}>{body}</Typography>
    </Box>
  )
}

function Card({ to, title, body, label, seed, children }: { to: string; title: string; body: string; label: string; seed: number; children: ReactNode }) {
  return (
    <Box component={Link} to={to} sx={{ display: 'flex', flexDirection: 'column', borderRadius: t.radius.card, overflow: 'hidden', border: `1px solid ${t.color.borderPanel}`, background: t.color.panel, color: 'inherit', textDecoration: 'none', transition: 'border-color .2s', '&:hover': { borderColor: '#5A8AF5' } }}>
      <Box sx={{ p: 2.5, minHeight: 116 }}>
        <Typography sx={{ fontSize: 16, fontWeight: 500, color: t.color.text }}>{title}</Typography>
        <Typography sx={{ ...t.type.small, color: t.color.textMuted, mt: 1 }}>{body}</Typography>
      </Box>
      <Box sx={{ position: 'relative', height: 280, mx: 1.25, borderRadius: '6px', overflow: 'hidden' }}>
        <PixelField seed={seed} />
        {children}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2.5, py: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box component="img" src={MARK_SRC} alt="" sx={{ width: 16, height: 16 }} />
          <Typography sx={{ fontFamily: fonts.code, fontSize: 13, fontWeight: 700, letterSpacing: '.04em', color: t.color.text }}>{BRAND.name.toUpperCase()}</Typography>
        </Box>
        <Typography sx={{ fontSize: 12, color: t.color.textMuted }}>{label}</Typography>
      </Box>
    </Box>
  )
}

const pct = (w: number) => `${(w > 1 ? w : w * 100).toFixed(1)}%`

export function BasketWays() {
  const { data } = useBaskets()
  const list = data?.baskets ?? []
  const b: Basket | undefined = list.find((x) => x.chain === 'Base' && x.holdings.length >= 4) ?? list.find((x) => x.holdings.length >= 4) ?? list[0]
  const pay = b?.chain === 'BNB Chain' ? 'USDT' : 'USDC'
  const legs = (b?.holdings ?? []).slice(0, 5)
  const sym = b?.symbol ?? 'BASKET'
  return (
    <Box sx={{ pt: t.layout.sectionTop }}>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'flex-end' }, gap: 3, pb: 4 }}>
        <Typography component="h2" sx={{ ...t.type.h2, color: t.color.text }}>Build. Buy. Automate.</Typography>
        <Typography sx={{ ...t.type.small, color: t.color.textMuted, maxWidth: 400 }}>One basket, three ways to use it. Holdings and weights come from the basket contract, and every buy settles on-chain from your own address.</Typography>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
        <Card to="/index/create" title="Index baskets" body="Put a theme in one token. Every holding and its weight is readable on-chain." label="Build" seed={3}>
          <Window title={`${sym.toLowerCase()}.index`}>
            <Ln n={1}><Box component="span" sx={{ color: C.num }}>index</Box> <Box component="span" sx={{ color: C.key }}>{sym}</Box> {'{'}</Ln>
            {legs.map((h, i) => (
              <Ln key={h.symbol} n={i + 2} active={i === 2}>
                {'  '}<b>{h.ticker || h.symbol}</b> <Box component="span" sx={{ color: C.num }}>{pct(h.weight)}</Box> <Box component="span" sx={{ color: C.dim }}>{'// '}{h.name}</Box>
              </Ln>
            ))}
            <Ln n={legs.length + 2}>{'}'} <Box component="span" sx={{ color: C.dim }}>{'// Σ = 100%'}</Box></Ln>
          </Window>
        </Card>
        <Card to="/rwa-baskets/discover" title="One-order buying" body="Pay once and get every leg of the basket. No hopping between issuers or chains." label="Buy" seed={7}>
          <Window title={`Buy ${sym} · On-chain`} badge={b?.chain ?? 'On-chain'}>
            {legs.slice(0, 4).map((h, i) => (
              <Ln key={h.symbol} n={i + 1} active={i === 0}>
                <b>{pay}</b> <Box component="span" sx={{ color: C.dim }}>→</Box> <Box component="span" sx={{ color: C.key }}>{h.ticker || h.symbol}</Box> <Box component="span" sx={{ color: C.num }}>{pct(h.weight)}</Box>
              </Ln>
            ))}
            <Note title="Quote first, then sign" body="Each leg is quoted before you confirm the order." />
          </Window>
        </Card>
        <Card to="/auto-invest" title="Auto-invest" body="Pick an amount and a schedule. The buys run on time while the funds stay in your wallet." label="Automate" seed={11}>
          <Window title="✓ Plan" badge="Non-custodial">
            <Ln><Box component="span" sx={{ color: C.dim }}>›</Box> <b>Buy</b> <Box component="span" sx={{ color: C.key }}>{sym}</Box> · weekly</Ln>
            <Ln><Box component="span" sx={{ color: C.dim }}>›</Box> <b>Amount</b> <Box component="span" sx={{ color: C.num }}>100 {pay}</Box></Ln>
            <Ln active><Box component="span" sx={{ color: C.dim }}>›</Box> <b>Next</b> <Box component="span" sx={{ color: C.key }}>in 7 days</Box></Ln>
            <Note title="Stop any time" body="Cancel the plan from your portfolio and nothing else is bought." />
          </Window>
        </Card>
      </Box>
    </Box>
  )
}

// Buy the share itself: Ondo's tokenized Chinese stocks on BNB Chain, bought with USDT right here and held in your wallet.
// Night-blue like the cover: the two companies you can buy now as large cards with the amount right on them,
// then every other Chinese company on Xenetra with its price, a chart and a paired launch.
import { useState, type ReactNode } from 'react'
import { Avatar, Box, Button, InputBase, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { gutter, t } from '../theme/tokens'
import { Bt } from '../theme/styles'
import { T, tr } from '../lib/i18n'
import { useWallet } from '../components/WalletProvider'
import { usePerpCandles, usePerpStats, type PerpMarket } from '../lib/aster'
import { price } from '../lib/perpFormat'
import { SwapDialog } from '../components/SwapDialog'
import { SPOT, SPOT_MISSING, useSpotBalances, useSpotCheck, type SpotToken } from '../lib/spot'

const num = { fontVariantNumeric: 'tabular-nums' } as const
const mono = { fontFamily: "'Geist Mono Variable', ui-monospace, SFMono-Regular, Menlo, monospace" } as const
const display = { fontFamily: "'Mona Sans Variable', 'Geist Variable', sans-serif", fontStretch: '108%' } as const
const kicker = { ...mono, fontSize: 12, letterSpacing: '3px', textTransform: 'uppercase', color: '#7FA6C9' } as const
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`
const line = 'rgba(150,205,255,.16)'
// A corner mark at each corner, in ice blue.
const ice = '#BDF4FF', g = `linear-gradient(${ice}, ${ice})`
const corners = { backgroundImage: Array(8).fill(g).join(','), backgroundRepeat: 'no-repeat', backgroundSize: '13px 2px,2px 13px,13px 2px,2px 13px,13px 2px,2px 13px,13px 2px,2px 13px', backgroundPosition: 'top left,top left,top right,top right,bottom left,bottom left,bottom right,bottom right' } as const

function Change({ v, size = 15 }: { v?: number; size?: number }) {
  if (v == null || !Number.isFinite(v)) return null
  return <Box component="span" sx={{ ...mono, ...num, fontSize: size, color: v >= 0 ? t.color.up : t.color.red }}>{v >= 0 ? '▲' : '▼'} {Math.abs(v).toFixed(2)}%</Box>
}

// The last day of mark prices, stretched across the card.
function Spark({ symbol, up, h = 56 }: { symbol: string; up: boolean; h?: number }) {
  const bars = usePerpCandles(symbol, '15m', 96).data ?? []
  if (bars.length < 2) return <Box sx={{ height: h }} />
  const c = bars.map((b) => b.close), lo = Math.min(...c), hi = Math.max(...c), span = hi - lo || 1
  const pts = c.map((v, i) => `${((i / (c.length - 1)) * 400).toFixed(1)},${(h - 4 - ((v - lo) / span) * (h - 8)).toFixed(1)}`).join(' ')
  return <svg width="100%" height={h} viewBox={`0 0 400 ${h}`} preserveAspectRatio="none" aria-hidden style={{ display: 'block' }}><polyline points={pts} fill="none" stroke={up ? 'var(--c-up)' : 'var(--c-red)'} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>
}

function Label({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2, mt: { xs: 5, md: 6 }, mb: 1.75 }}>
      <Typography component="h2" sx={kicker}>{left}</Typography>
      {right && <Box sx={{ ...kicker, display: { xs: 'none', sm: 'block' }, '& a': { color: ice, textDecoration: 'none' } }}>{right}</Box>}
    </Box>
  )
}

type OnSwap = (s: SpotToken, side: 'buy' | 'sell', amount?: string) => void
function LiveCard({ s, bal, ok, onSwap }: { s: SpotToken; bal?: number; ok?: boolean; onSwap: OnSwap }) {
  const st = usePerpStats().data?.[s.m.symbol]
  const [usdt, setUsdt] = useState('100')
  const [copied, setCopied] = useState(false)
  const n = +usdt.replace(',', '.')
  const est = st?.mark && n > 0 ? n / st.mark : 0
  return (
    <Box sx={{ ...corners, p: { xs: 2.25, md: 3 }, border: `1px solid ${line}`, background: 'linear-gradient(180deg, rgba(22,48,95,.55), rgba(6,16,42,.85))', minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
        <Avatar src={s.m.logo} alt="" sx={{ width: 48, height: 48, background: '#fff' }}>{s.m.ticker[0]}</Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h3" sx={{ fontSize: 22, fontWeight: 600, lineHeight: 1.2 }}>{tr(s.m.name, s.m.zh)}</Typography>
          <Typography sx={{ fontSize: 13, color: '#7FA6C9' }}>{tr(s.m.zh, s.m.name)} · {s.symbol}</Typography>
        </Box>
        <Box sx={{ ...mono, ml: 'auto', fontSize: 11, letterSpacing: '2px', color: '#02081A', background: ice, px: 1.1, py: 0.6 }}><T en="LIVE" zh="可买入" /></Box>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1.75, mt: 2.75 }}>
        <Typography sx={{ ...display, ...num, fontSize: { xs: 38, md: 44 }, fontWeight: 500, lineHeight: 1, letterSpacing: '-1px' }}>{st ? price(st.mark) : '-'}</Typography>
        <Box sx={{ pb: 0.5 }}><Change v={st?.change} /></Box>
      </Box>
      <Box sx={{ mt: 1.5 }}><Spark symbol={s.m.symbol} up={(st?.change ?? 0) >= 0} /></Box>
      <Box component="form" onSubmit={(e) => { e.preventDefault(); onSwap(s, 'buy', n > 0 ? String(n) : undefined) }} sx={{ display: 'flex', gap: 1.25, mt: 2.25 }}>
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', height: 48, px: 1.75, border: `1px solid ${line}`, background: 'rgba(2,8,26,.6)', '&:focus-within': { borderColor: ice } }}>
          <InputBase value={usdt} onChange={(e) => setUsdt(e.target.value.replace(/[^\d.,]/g, ''))} inputProps={{ inputMode: 'decimal', 'aria-label': tr(`USDT to spend on ${s.m.name}`, `用于买入${s.m.zh}的 USDT`) }} sx={{ ...mono, ...num, flex: 1, minWidth: 0, fontSize: 16, color: t.color.text }} />
          <Box component="span" sx={{ ...mono, fontSize: 15, color: '#7FA6C9' }}>USDT</Box>
        </Box>
        <Button type="submit" sx={{ ...Bt, height: 48, px: { xs: 2.25, md: 3.25 }, borderRadius: 0, fontSize: 15, fontWeight: 600 } as object}><T en="Buy" zh="买入" /></Button>
        <Button onClick={() => onSwap(s, 'sell')} sx={{ height: 48, px: { xs: 2, md: 3 }, borderRadius: 0, fontSize: 15, fontWeight: 600, color: t.color.text, border: '1px solid rgba(150,205,255,.3)', '&:hover': { background: t.color.hover } }}><T en="Sell" zh="卖出" /></Button>
      </Box>
      <Box sx={{ ...mono, ...num, display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mt: 1.75, fontSize: 12, color: '#7FA6C9' }}>
        <span>{bal ? tr(`You hold ${bal.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${s.symbol}`, `持有 ${bal.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${s.symbol}`) : est ? `≈ ${est.toLocaleString('en-US', { maximumFractionDigits: 3 })} ${s.symbol}` : ' '}</span>
        <Box component="button" type="button" title={s.token} onClick={() => { void navigator.clipboard.writeText(s.token); setCopied(true); setTimeout(() => setCopied(false), 1200) }} sx={{ all: 'unset', cursor: 'pointer', color: ok === false ? t.color.red : '#7FA6C9', '&:hover': { color: t.color.text } }}>
          {copied ? tr('Copied', '已复制') : `CA ${short(s.token)}`}{ok === true ? ' ✓' : ok === false ? ' ✕' : ''}
        </Box>
      </Box>
    </Box>
  )
}

// A Chinese company with no share token yet: its price, a chart, and a token launch paired with it.
function OtherCard({ m }: { m: PerpMarket }) {
  const st = usePerpStats().data?.[m.symbol]
  const btn = { flex: 1, minWidth: 0, height: 34, borderRadius: 0, fontSize: 12.5, fontWeight: 500, lineHeight: 1.15, color: t.color.textSoft, border: `1px solid ${line}`, textAlign: 'center', '&:hover': { background: t.color.hover, color: t.color.text } } as const
  return (
    <Box sx={{ p: 2.25, border: '1px solid rgba(150,205,255,.1)', background: 'rgba(150,205,255,.04)', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <Avatar src={m.logo} alt="" sx={{ width: 34, height: 34, background: '#fff' }}>{m.ticker[0]}</Avatar>
      <Typography component="h3" sx={{ mt: 1.5, fontSize: 16, fontWeight: 600 }}>{tr(m.name, m.zh)}</Typography>
      <Typography sx={{ fontSize: 13, color: '#7FA6C9' }}>{tr(m.zh, m.name)}</Typography>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1, mt: 1.25 }}>
        <Typography sx={{ ...display, ...num, fontSize: 22, fontWeight: 500 }}>{st ? price(st.mark) : '-'}</Typography>
        <Change v={st?.change} size={12} />
      </Box>
      <Box sx={{ ...mono, mt: 1.5, pt: 1.25, borderTop: `1px dashed ${line}`, fontSize: 10.5, letterSpacing: '1.5px', textTransform: 'uppercase', color: '#7FA6C9' }}><T en="No share token yet" zh="暂无股票代币" /></Box>
      <Box sx={{ display: 'flex', gap: 0.75, mt: 1.25 }}>
        <Button component={Link} to={`/trade/${m.ticker}`} sx={btn}><T en="Chart" zh="走势" /></Button>
        <Button component={Link} to={`/launch?company=${m.ticker}`} sx={btn}><T en="Launch paired" zh="发行配对代币" /></Button>
      </Box>
    </Box>
  )
}

export default function SpotPage() {
  const [open, setOpen] = useState<{ s: SpotToken; side: 'buy' | 'sell'; amount?: string } | null>(null)
  const { account } = useWallet()
  const bal = useSpotBalances(account?.address).data
  const check = useSpotCheck().data
  const step = (n: number, en: string, zh: string) => (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, whiteSpace: 'nowrap' }}>
      <Box component="b" sx={{ display: 'inline-grid', placeItems: 'center', width: 22, height: 22, border: `1px solid ${ice}`, color: ice, fontWeight: 500 }}>{n}</Box><T en={en} zh={zh} />
    </Box>
  )
  const dash = <Box component="span" aria-hidden sx={{ flex: '0 0 46px', height: '1px', background: 'rgba(189,244,255,.3)', display: { xs: 'none', md: 'block' } }} />
  return (
    <Box sx={{ maxWidth: 1400, mx: 'auto', px: gutter, pt: { xs: 4, md: 7 }, pb: 2 }}>
      <Typography sx={kicker}><T en="Buy shares · BNB Chain" zh="买股票 · BNB Chain" /></Typography>
      <Typography component="h1" sx={{ ...display, mt: 1.75, fontSize: { xs: 44, md: 64 }, fontWeight: 500, lineHeight: 1.02, letterSpacing: { xs: '-1.2px', md: '-2px' } }}>
        <T en={<>Chinese shares,<br />in your wallet.</>} zh={<>中国公司股票，<br />就在您的钱包里。</>} />
      </Typography>
      <Typography sx={{ mt: 2, maxWidth: 640, fontSize: { xs: 16, md: 17 }, lineHeight: 1.55, color: t.color.textSoft }}>
        <T en="One token tracks one real share. Issued by Ondo Global Markets, bought with USDT, held like any other BEP-20 token." zh="一个代币对应一股真实股票。由 Ondo Global Markets 发行，用 USDT 买入，像其他 BEP-20 代币一样持有。" />
      </Typography>
      <Box sx={{ ...mono, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: { xs: 1.5, md: 1.75 }, mt: 3.5, fontSize: 13, letterSpacing: '1px', textTransform: 'uppercase', color: '#C9DCEB' }}>
        {step(1, 'USDT on BNB Chain', 'BNB Chain 上的 USDT')}{dash}{step(2, 'Press Buy', '点击买入')}{dash}{step(3, 'It’s in your wallet', '存入您的钱包')}
      </Box>

      <Label left={<T en={`Available now · ${SPOT.length}`} zh={`现在可买 · ${SPOT.length}`} />} right={<Link to="/bridge"><T en="Need USDT? Bridge →" zh="需要 USDT？跨链 →" /></Link>} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0,1fr))' }, gap: 2.5 }}>
        {SPOT.map((s) => <LiveCard key={s.token} s={s} bal={bal?.[s.token]} ok={check?.[s.token]} onSwap={(x, side, amount) => setOpen({ s: x, side, amount })} />)}
      </Box>

      <Label left={<T en={`More Chinese companies · ${SPOT_MISSING.length}`} zh={`更多中国公司 · ${SPOT_MISSING.length}`} />} right={<T en="Chart and paired launches" zh="走势与配对发行" />} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', sm: 'repeat(3, minmax(0,1fr))', lg: `repeat(${SPOT_MISSING.length}, minmax(0,1fr))` }, gap: 1.75 }}>
        {SPOT_MISSING.map((m) => <OtherCard key={m.symbol} m={m} />)}
      </Box>

      <Typography sx={{ mt: 4.5, fontSize: 12.5, lineHeight: 1.7, color: t.color.textLabel, maxWidth: 900 }}>
        <T en="Prices are reference marks from Aster and may be delayed; the swap window shows the real quote. ✓ means the contract on BNB Chain reports the expected symbol. Swaps are routed by LI.FI (0.25% fee) across BNB Chain’s DEXs and market makers. Share tokens are issued by Ondo Global Markets, independent of Xenetra, and are not available to US persons or in some other countries. Xenetra does not hold your funds or take a fee on these swaps. Nothing here is investment advice." zh="价格为 Aster 的参考标记价，可能有延迟，实际报价以兑换窗口为准。✓ 表示 BNB Chain 上的合约返回了预期的代号。兑换由 LI.FI（0.25% 手续费）在 BNB Chain 的 DEX 和做市商之间路由。股票代币由独立于先拓的 Ondo Global Markets 发行，不向美国人士及部分国家提供。先拓不持有您的资金，也不对这些兑换收费。本页内容不构成投资建议。" />
      </Typography>
      {open && <SwapDialog key={`${open.s.token}-${open.side}`} s={open.s} side={open.side} amount={open.amount} onClose={() => setOpen(null)} />}
    </Box>
  )
}

// One market: the chart, the Long/Short ticket, and the account's positions underneath.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Avatar, Box, Button, InputBase, Menu, MenuItem, Slider, Typography } from '@mui/material'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { formatUnits, parseUnits } from 'viem'
import { gutter, t } from '../theme/tokens'
import { Bt, Ct, Lt } from '../theme/styles'
import { Panel, Pct } from '../components/ui'
import { T, tr } from '../lib/i18n'
import { useWallet } from '../components/WalletProvider'
import { ChevronDownIcon } from '../components/icons'
import { PerpChart } from '../components/PerpChart'
import { errText, price, usd2 } from '../lib/perpFormat'
import type { Phase } from '../lib/bsc'
import { certifyTrade, linkPqKey } from '../lib/tradeCert'
import { TradeCerts } from '../components/TradeCerts'
import {
  PERP_MARKETS, closePosition, depositUsdt, enableTrading, floorTo, liqPrice, marketOf, openPosition, revokeKey, tradingKey, useBook, useBrackets, useFills, usePerpAccount, usePerpCandles, usePerpStats,
  useRules, useTakerFee, useUsdtBalance, walkBook, worstPrice, type Interval, type PerpMarket, type Position, type TradingKey,
} from '../lib/aster'

const num = { fontVariantNumeric: 'tabular-nums' } as const
const seg = (on: boolean) => ({ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', px: 1.5, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', fontSize: 13, fontWeight: 500, color: on ? t.color.text : t.color.textMuted, background: on ? t.color.active : 'transparent', '&:hover': { color: t.color.text }, '&:focus-visible': { outline: `2px solid ${t.color.accent}` } }) as const
const PHASE: Partial<Record<Phase, [string, string]>> = { switching: ['Switch to BNB Chain in your wallet…', '请在钱包中切换到 BNB Chain…'], approving: ['Approve USDT in your wallet…', '请在钱包中授权 USDT…'], confirming: ['Confirm in your wallet…', '请在钱包中确认…'], pending: ['Waiting for confirmation…', '等待确认…'] }

const Line = ({ k, children }: { k: ReactNode; children: ReactNode }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 1, borderTop: `1px solid ${t.color.border}`, fontSize: 13 }}>
    <Box component="span" sx={{ color: t.color.textMuted }}>{k}</Box><Box component="span" sx={{ ...num, fontWeight: 500, textAlign: 'right' }}>{children}</Box>
  </Box>
)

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
      <Menu anchorEl={el} open={!!el} onClose={() => setEl(null)} slotProps={{ paper: { sx: { ...Ct, width: { xs: 'calc(100vw - 32px)', sm: 520 }, maxHeight: 460 } as object }, list: { sx: { display: 'grid', gridTemplateColumns: '1fr 1fr', p: 1, columnGap: 1, alignItems: 'start' } } }}>
        {(['cn', 'us'] as const).map((r) => (
          <Box key={r} component="li" sx={{ listStyle: 'none', minWidth: 0 }}>
            <Typography sx={{ px: 1.5, py: 1, fontSize: 12, color: t.color.textLabel }}>{r === 'cn' ? <T en="Chinese companies" zh="中国公司" /> : <T en="US companies" zh="美国公司" />}</Typography>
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

// Ranges as on a broker's chart; each maps to the candle size that gives about two hundred points.
const RANGES: [string, Interval, number][] = [['1D', '5m', 288], ['1W', '1h', 168], ['1M', '4h', 180], ['6M', '1d', 183], ['1Y', '1d', 365], ['5Y', '1w', 260]]

function ChartPanel({ m }: { m: PerpMarket }) {
  const [r, setR] = useState(0)
  const [candles, setCandles] = useState(false)
  const [label, iv, limit] = RANGES[r]
  const q = usePerpCandles(m.symbol, iv, limit)
  const bars = q.data ?? []
  const first = bars[0]?.open, last = bars.at(-1)
  const change = first && last ? (last.close / first - 1) * 100 : undefined
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <Box sx={{ ...num, display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: 13, color: t.color.textMuted, mb: 1 }}>
        <span>{last ? new Date(last.time * 1000).toLocaleString(tr('en-US', 'zh-CN'), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</span>
        <span>{last && <>{price(last.close)} <Pct v={change} /> {label}</>}</span>
      </Box>
      <Box sx={{ position: 'relative', height: { xs: 320, md: 'clamp(380px, calc(100dvh - 330px), 620px)' } }}>
        <PerpChart bars={bars} line={!candles} intraday={r < 3} fitKey={`${m.symbol}-${r}`} fit label={`${m.name} mark price, ${label}`} />
        {!bars.length && <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 14, color: t.color.textMuted, zIndex: 3 }}>{q.isError ? <T en="The chart is not loading right now." zh="暂时无法加载图表。" /> : <T en="Loading the chart…" zh="正在加载图表…" />}</Box>}
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 1, mt: 1, pt: 1, borderTop: `1px solid ${t.color.border}` }}>
        <Box role="group" aria-label={tr('Range', '时间范围')} sx={{ display: 'flex' }}>{RANGES.map(([x], i) => <Box key={x} component="button" type="button" aria-pressed={i === r} onClick={() => setR(i)} sx={{ ...seg(i === r), px: { xs: 1.1, sm: 1.5 } }}>{x}</Box>)}</Box>
        <Box component="button" type="button" aria-pressed={candles} onClick={() => setCandles((c) => !c)} sx={seg(candles)}><T en="Candles" zh="K线" /></Box>
      </Box>
    </Box>
  )
}

// A tiny line of the last day's closes, for the trade card.
function Spark({ bars, up }: { bars: { close: number }[]; up: boolean }) {
  if (bars.length < 2) return <Box sx={{ width: 120, height: 36 }} />
  const c = bars.map((b) => b.close), lo = Math.min(...c), hi = Math.max(...c), span = hi - lo || 1
  const pts = c.map((v, i) => `${((i / (c.length - 1)) * 120).toFixed(1)},${(34 - ((v - lo) / span) * 32).toFixed(1)}`).join(' ')
  return <svg width="120" height="36" viewBox="0 0 120 36" aria-hidden><polyline points={pts} fill="none" stroke={up ? 'var(--c-up)' : 'var(--c-red)'} strokeWidth="1.6" strokeLinejoin="round" /></svg>
}

function Summary({ m, held, available }: { m: PerpMarket; held: Position[]; available?: number }) {
  const s = usePerpStats().data?.[m.symbol]
  const day = usePerpCandles(m.symbol, '5m', 288).data ?? []
  const lo = day.length ? Math.min(...day.map((b) => b.low)) : undefined, hi = day.length ? Math.max(...day.map((b) => b.high)) : undefined
  const at = s && lo != null && hi != null && hi > lo ? Math.min(1, Math.max(0, (s.mark - lo) / (hi - lo))) : 0.5
  const small = { ...num, fontSize: 12, color: t.color.textLabel }
  return (
    <Box sx={{ display: 'grid', gap: 1.25, pb: 1.75, borderBottom: `1px solid ${t.color.border}` }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Avatar src={m.logo} sx={{ width: 30, height: 30, background: '#fff', border: `1px solid ${t.color.border}` }}>{m.ticker[0]}</Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{m.ticker}</Typography>
          <Typography sx={{ ...num, fontSize: 13 }}>{s ? price(s.mark) : '-'} <Pct v={s?.change} /></Typography>
        </Box>
        <Spark bars={day} up={(s?.change ?? 0) >= 0} />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'auto auto minmax(0,1fr) auto', alignItems: 'center', columnGap: 1, ...small }}>
        <T en="Day" zh="日内" /><span>{lo != null ? price(lo) : '-'}</span>
        <Box role="img" aria-label={tr('Price within today’s range', '当前价格在日内区间的位置')} sx={{ position: 'relative', height: 2, background: t.color.chip, borderRadius: 1 }}><Box sx={{ position: 'absolute', top: -3, left: `calc(${at * 100}% - 4px)`, width: 8, height: 8, borderRadius: '50%', background: t.color.text }} /></Box>
        <span>{hi != null ? price(hi) : '-'}</span>
      </Box>
      <Box sx={{ ...small, display: 'flex', justifyContent: 'space-between' }}>
        <span>{held.length ? held.map((p) => `${p.side === 'LONG' ? tr('Long', '多') : tr('Short', '空')} ${p.qty}`).join(' · ') : <T en="No position" zh="未持仓" />}</span>
        {available != null && <span><T en="Available" zh="可用" /> <Box component="b" sx={{ color: t.color.text, fontWeight: 600 }}>{usd2(available)}</Box></span>}
      </Box>
    </Box>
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

type Ctx = ReturnType<typeof useTxCtx>
function useTxCtx(onPhase: (p: Phase) => void) {
  const w = useWallet()
  return w.account && w.walletClient ? { walletClient: w.walletClient, account: w.account, switchChain: w.switchChain, onPhase } : null
}

function Deposit({ ctx, phase, setPhase, onDone, first }: { ctx: NonNullable<Ctx>; phase: Phase; setPhase: (p: Phase) => void; onDone: () => void; first: boolean }) {
  const [v, setV] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const bal = useUsdtBalance(ctx.account.address)
  const amount = (() => { try { return parseUnits(v || '0', 18) } catch { return 0n } })()
  const tooMuch = bal.data != null && amount > bal.data
  const busy = !!PHASE[phase]
  const go = async () => {
    setMsg(null)
    try {
      await depositUsdt(ctx, amount)
      setMsg({ ok: true, text: tr('Deposit confirmed on BNB Chain. Aster credits it in a minute or two.', '存款已在 BNB Chain 确认，Aster 会在一两分钟内入账。') }); setV(''); onDone()
    } catch (e) { setMsg({ ok: false, text: errText(e) }) } finally { setPhase('idle') }
  }
  return (
    <Box sx={{ display: 'grid', gap: 1.25 }}>
      {first && <Typography sx={{ fontSize: 13, color: t.color.textMuted }}><T en="Your trading balance is empty. Deposit USDT from BNB Chain into your own Aster account to start." zh="交易余额为空。请从 BNB Chain 存入 USDT 到您自己的 Aster 账户。" /></Typography>}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.75, height: 52, borderRadius: t.radius.input, background: t.color.tile }}>
        <InputBase value={v} onChange={(e) => /^\d*\.?\d{0,6}$/.test(e.target.value) && setV(e.target.value)} placeholder="0.00" inputProps={{ inputMode: 'decimal', 'aria-label': tr('USDT to deposit', '存入 USDT 数量') }} sx={{ flex: 1, fontSize: 20, ...num }} />
        <Button onClick={() => bal.data && setV(formatUnits(bal.data, 18).replace(/(\.\d{6})\d+$/, '$1'))} sx={{ minWidth: 0, fontSize: 12, color: t.color.text }}>Max</Button>
      </Box>
      <Typography sx={{ ...num, fontSize: 12, color: tooMuch ? t.color.red : t.color.textMuted }}><T en="In your wallet:" zh="钱包余额：" /> {bal.data != null ? (+formatUnits(bal.data, 18)).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '-'} USDT</Typography>
      <Button disabled={busy || amount === 0n || tooMuch} onClick={go} sx={{ ...Bt, width: '100%' } as object}>{busy ? <T en={PHASE[phase]![0]} zh={PHASE[phase]![1]} /> : <T en="Deposit USDT" zh="存入 USDT" />}</Button>
      {msg && <Typography role="status" sx={{ fontSize: 13, color: msg.ok ? t.color.up : t.color.red }}>{msg.text}</Typography>}
    </Box>
  )
}

function Ticket({ m, k, refreshKey }: { m: PerpMarket; k: TradingKey | null; refreshKey: () => void }) {
  const w = useWallet()
  const qc = useQueryClient()
  const user = w.account?.address
  const [long, setLong] = useState(true)
  const [margin, setMargin] = useState('')
  const [lev, setLev] = useState(2)
  const [phase, setPhase] = useState<Phase>('idle')
  const [adding, setAdding] = useState(false)
  const [sending, setSending] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const ctx = useTxCtx(setPhase)
  const acct = usePerpAccount(user, k)
  const { data: rules } = useRules(m.symbol)
  const { data: brackets } = useBrackets(m.symbol)
  const { data: book } = useBook(m.symbol)
  const mark = usePerpStats().data?.[m.symbol]?.mark
  const fee = useTakerFee(m.symbol, user, k, !!acct.data?.funded)
  useEffect(() => { setMsg(null); setMargin('') }, [m.symbol])

  const maxLev = brackets?.[0].maxLev ?? 2
  const L = Math.min(lev, maxLev)
  const worst = mark && rules ? worstPrice(mark, long, rules) : undefined
  // Sized at the worst price, so the margin typed is the most the position can use.
  const qty = worst && rules ? floorTo((+margin || 0) * L / +worst, rules.step) : '0'
  const fill = book && worst && +qty > 0 ? walkBook(long ? book.asks : book.bids, +qty, +worst, long) : undefined
  const entry = fill?.avg ?? mark
  const notional = +qty * (entry ?? 0)
  const bracket = brackets?.find((b) => notional < b.cap) ?? brackets?.at(-1)
  const liq = entry && bracket && +qty > 0 ? liqPrice(entry, L, bracket.mmr, long) : undefined
  const held = acct.data?.positions.filter((p) => p.symbol === m.symbol) ?? []
  const problem = !(+margin > 0) ? null
    : rules && !rules.trading ? tr('This market is paused at Aster.', '该市场在 Aster 已暂停。')
    : rules && (notional < rules.minNotional || +qty < rules.minQty) ? tr(`The smallest position is ${usd2(rules.minNotional)}.`, `最小仓位为 ${usd2(rules.minNotional)}。`)
    : bracket && L > bracket.maxLev ? tr(`At this size the limit is ${bracket.maxLev}x.`, `此规模最高 ${bracket.maxLev} 倍杠杆。`)
    : rules && +qty > rules.maxQty ? tr('This is larger than one order can be.', '超过单笔订单上限。')
    : acct.data?.funded && +margin > acct.data.available ? tr('More than your available balance.', '超过可用余额。') : null

  const enable = async () => {
    if (!ctx) return
    setMsg(null)
    try {
      await enableTrading(ctx); refreshKey()
      // A second free signature links this browser's post-quantum key, used to sign a receipt for every trade.
      setPhase('confirming'); await linkPqKey(ctx.walletClient, ctx.account.address).catch(() => { /* can be linked later */ })
    } catch (e) { setMsg({ ok: false, text: errText(e) }) } finally { setPhase('idle') }
  }
  const submit = async () => {
    if (!user || !k || !worst) return
    setSending(true); setMsg(null)
    try {
      const r = await openPosition(user, k, { symbol: m.symbol, long, qty, price: worst, lev: L, hedge: !!acct.data?.hedge, hasPosition: held.length > 0 })
      const got = +r.executedQty
      if (got > 0) certifyTrade({ user, symbol: m.symbol, action: 'open', side: long ? 'LONG' : 'SHORT', qty: r.executedQty, price: r.avgPrice, orderId: String(r.orderId) })
      setMsg(got > 0
        ? { ok: true, text: tr(`${long ? 'Long' : 'Short'} opened: ${got} ${m.ticker} at ${price(+r.avgPrice)}. Post-quantum receipt signed.${got < +qty ? ' The rest found no seller within your price and was cancelled.' : ''}`, `已开${long ? '多' : '空'}：${got} ${m.ticker}，均价 ${price(+r.avgPrice)}。已签署抗量子收据。${got < +qty ? '其余部分在您的价格内未成交，已取消。' : ''}`) }
        : { ok: false, text: tr('Nothing filled within your worst price, so the order was cancelled. No position was opened.', '在您的最差价格内没有成交，订单已取消，未开仓。') })
      if (got > 0) setMargin('')
      qc.invalidateQueries({ queryKey: ['perp-account'] })
    } catch (e) { setMsg({ ok: false, text: errText(e) }) } finally { setSending(false) }
  }
  const busy = !!PHASE[phase]
  const funded = !!acct.data?.funded
  const tone = long ? '#15803D' : '#C62828'
  const side = (on: boolean, c: string) => ({ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', flex: 1, height: 42, display: 'grid', placeItems: 'center', borderRadius: '9px', fontSize: 15, fontWeight: 600, color: on ? '#fff' : t.color.textMuted, background: on ? c : 'transparent', transition: `background ${t.motion.fast}`, '&:focus-visible': { outline: `2px solid ${t.color.accent}` } }) as const

  return (
    <Panel sx={{ p: 2, display: 'grid', gap: 1.75, alignSelf: 'start' }}>
      <Summary m={m} held={held} available={funded ? acct.data!.available : undefined} />
      <Box role="group" aria-label="Direction" sx={{ display: 'flex', p: 0.5, gap: 0.5, borderRadius: '12px', background: t.color.tile }}>
        <Box component="button" type="button" aria-pressed={long} onClick={() => setLong(true)} sx={side(long, '#15803D')}><T en="Long" zh="做多" /></Box>
        <Box component="button" type="button" aria-pressed={!long} onClick={() => setLong(false)} sx={side(!long, '#C62828')}><T en="Short" zh="做空" /></Box>
      </Box>
      <Box>
        <Box sx={{ fontSize: 13, mb: 0.75 }}><T en="Margin" zh="保证金" /></Box>
        <Box sx={{ display: 'flex', alignItems: 'center', px: 1.75, height: 56, borderRadius: t.radius.input, background: t.color.tile }}>
          <InputBase value={margin} onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setMargin(e.target.value)} placeholder="0.00" inputProps={{ inputMode: 'decimal', 'aria-label': tr('Margin in USDT', '保证金 USDT') }} sx={{ flex: 1, fontSize: 24, ...num }} />
          <Box component="span" sx={{ fontSize: 13, fontWeight: 600, color: t.color.textMuted }}>USDT</Box>
        </Box>
      </Box>
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span><T en="Leverage" zh="杠杆" /></span><Box component="span" sx={{ ...num, fontWeight: 600 }}>{L}x</Box></Box>
        <Box sx={{ px: 1 }}><Slider value={L} min={1} max={maxLev} step={1} onChange={(_, v) => setLev(v as number)} aria-label={tr('Leverage', '杠杆')} sx={{ color: t.color.text, height: 4, py: 1.5, '& .MuiSlider-thumb': { width: 16, height: 16 } }} /></Box>
        <Box sx={{ ...num, display: 'flex', justifyContent: 'space-between', fontSize: 12, color: t.color.textLabel }}><span>1x</span><span>{maxLev}x <T en="max" zh="最高" /></span></Box>
      </Box>
      <Box>
        <Line k={<T en="Position" zh="仓位" />}>{+qty > 0 ? `${qty} ${m.ticker} · ${usd2(notional)}` : '-'}</Line>
        <Line k={<T en="Estimated entry" zh="预计开仓价" />}>{entry ? price(entry) : '-'}</Line>
        <Line k={<T en="Liquidation, about" zh="强平价（约）" />}>{+qty > 0 ? (liq ? price(liq) : <T en="None at 1x" zh="1 倍无强平" />) : '-'}</Line>
        <Line k={<T en="Worst price you accept" zh="可接受最差价格" />}>{worst ? price(+worst) : '-'}</Line>
        <Line k={<T en="Aster fee" zh="Aster 手续费" />}>{fee.data != null ? `${(fee.data * 100).toFixed(3)}%${+qty > 0 ? ` · ${usd2(notional * fee.data)}` : ''}` : <T en="Shown once funded" zh="入金后显示" />}</Line>
      </Box>
      {fill && !fill.complete && <Typography sx={{ fontSize: 13, color: '#D97706' }}><T en={`Only about ${fill.filled.toFixed(2)} ${m.ticker} can fill at your price right now. The rest would be cancelled.`} zh={`目前约 ${fill.filled.toFixed(2)} ${m.ticker} 可在您的价格内成交，其余将取消。`} /></Typography>}
      {problem && <Typography role="alert" sx={{ fontSize: 13, color: t.color.red }}>{problem}</Typography>}

      {!user ? <Button onClick={w.openWalletMenu} sx={{ ...Bt, width: '100%', height: 48 } as object}><T en="Connect wallet" zh="连接钱包" /></Button>
        : !k ? (
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Button disabled={busy} onClick={enable} sx={{ ...Bt, width: '100%', height: 48 } as object}>{busy ? <T en={PHASE[phase]![0]} zh={PHASE[phase]![1]} /> : <T en="Enable trading" zh="启用交易" />}</Button>
            <Typography sx={{ fontSize: 12, color: t.color.textMuted }}><T en="One free signature. It lets this browser place perp orders for 30 days. It can never withdraw your funds." zh="只需一次免费签名。允许本浏览器在 30 天内下永续合约订单，永远无法提取您的资金。" /></Typography>
          </Box>
        )
        : acct.isLoading ? <Button disabled sx={{ ...Bt, height: 48 } as object}><T en="Reading your account…" zh="正在读取账户…" /></Button>
        : acct.isError ? (
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Typography role="alert" sx={{ fontSize: 13, color: t.color.red }}>{errText(acct.error)}</Typography>
            <Button onClick={() => acct.refetch()} sx={{ ...Lt, width: '100%' } as object}><T en="Try again" zh="重试" /></Button>
          </Box>
        )
        : !funded ? ctx && <Deposit ctx={ctx} phase={phase} setPhase={setPhase} first onDone={() => qc.invalidateQueries({ queryKey: ['perp-account'] })} />
        : (
          <Button disabled={sending || !!problem || !(+qty > 0)} onClick={submit} sx={{ ...Bt, width: '100%', height: 48, background: tone, color: '#fff', '&:hover': { background: tone, filter: 'brightness(1.08)' } } as object}>
            {sending ? <T en="Placing the order…" zh="正在下单…" /> : long ? <T en={`Long ${m.name}`} zh={`做多${m.zh}`} /> : <T en={`Short ${m.name}`} zh={`做空${m.zh}`} />}
          </Button>
        )}
      {msg && <Typography role="status" sx={{ fontSize: 13, color: msg.ok ? t.color.up : t.color.red }}>{msg.text}</Typography>}
      {funded && ctx && (adding
        ? <Deposit ctx={ctx} phase={phase} setPhase={setPhase} first={false} onDone={() => qc.invalidateQueries({ queryKey: ['perp-account'] })} />
        : <Button onClick={() => setAdding(true)} sx={{ ...Lt, width: '100%', height: 40, fontSize: 14 } as object}><T en="Deposit more" zh="继续存入" /></Button>)}
    </Panel>
  )
}

function Positions({ m, k, forget }: { m: PerpMarket; k: TradingKey | null; forget: () => void }) {
  const w = useWallet()
  const qc = useQueryClient()
  const user = w.account?.address
  const [tab, setTab] = useState<'pos' | 'hist' | 'cert'>('pos')
  const [, bump] = useState(0)
  const [linking, setLinking] = useState(false)
  const [closing, setClosing] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const a = usePerpAccount(user, k)
  const fills = useFills(m.symbol, user, k, tab === 'hist' && !!a.data?.funded)
  const id = (p: Position) => p.symbol + p.positionSide
  const close = async (p: Position) => {
    setClosing(id(p)); setMsg(null)
    try {
      const r = await closePosition(user!, k!, p), got = +r.executedQty
      if (got > 0) certifyTrade({ user: user!, symbol: p.symbol, action: 'close', side: p.side, qty: r.executedQty, price: r.avgPrice, orderId: String(r.orderId) })
      setMsg(got >= p.qty ? { ok: true, text: tr(`Closed at ${price(+r.avgPrice)}.`, `已平仓，均价 ${price(+r.avgPrice)}。`) } : { ok: false, text: got > 0 ? tr(`Closed ${got} of ${p.qty}. The book is thin; try the rest again.`, `已平 ${got} / ${p.qty}，盘口较薄，请重试其余部分。`) : tr('Nothing filled within 1% of the mark price. Your position is still open.', '在标记价格 1% 以内没有成交，仓位仍然持有。') })
      qc.invalidateQueries({ queryKey: ['perp-account'] })
    } catch (e) { setMsg({ ok: false, text: errText(e) }) } finally { setClosing(null) }
  }
  const revoke = async () => {
    if (!w.walletClient || !user || !k) return
    try { await w.switchChain(56); await revokeKey({ walletClient: w.walletClient, user }, k); forget() } catch (e) { setMsg({ ok: false, text: errText(e) }) }
  }
  const empty = (x: ReactNode) => <Typography sx={{ fontSize: 14, color: t.color.textMuted, py: 3 }}>{x}</Typography>
  const cell = { ...num, py: 1.25, pr: 2, textAlign: 'left', whiteSpace: 'nowrap', borderTop: `1px solid ${t.color.border}` } as const
  const th = { ...cell, borderTop: 0, fontSize: 12, fontWeight: 500, color: t.color.textLabel }
  return (
    <Panel sx={{ p: 2, minWidth: 0 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'space-between', alignItems: 'center' }}>
        <Box role="group" aria-label="Account" sx={{ display: 'flex' }}>
          <Box component="button" type="button" aria-pressed={tab === 'pos'} onClick={() => setTab('pos')} sx={seg(tab === 'pos')}><T en="Positions" zh="持仓" />{a.data?.positions.length ? ` (${a.data.positions.length})` : ''}</Box>
          <Box component="button" type="button" aria-pressed={tab === 'hist'} onClick={() => setTab('hist')} sx={seg(tab === 'hist')}><T en="History" zh="历史" /></Box>
          <Box component="button" type="button" aria-pressed={tab === 'cert'} onClick={() => setTab('cert')} sx={seg(tab === 'cert')}><T en="Certificates" zh="证书" /></Box>
        </Box>
        {k && <Box sx={{ display: 'flex', gap: 2, fontSize: 13, alignItems: 'center' }}>
          {a.data?.funded && <Box component="span" sx={num}><T en="Equity" zh="权益" /> {usd2(a.data.equity)}</Box>}
          <Box component="a" href="https://www.asterdex.com/en/portfolio" target="_blank" rel="noopener noreferrer" sx={{ color: t.color.text }}><T en="Withdraw on Aster" zh="在 Aster 提现" /></Box>
          <Box component="button" type="button" onClick={revoke} sx={{ all: 'unset', cursor: 'pointer', color: t.color.textMuted, textDecoration: 'underline' }}><T en="Revoke access" zh="撤销授权" /></Box>
        </Box>}
      </Box>
      {msg && <Typography role="status" sx={{ mt: 1, fontSize: 13, color: msg.ok ? t.color.up : t.color.red }}>{msg.text}</Typography>}
      <Box sx={{ overflowX: 'auto' }}>
        {tab === 'cert' ? (user ? <TradeCerts user={user} linking={linking} link={async () => { if (!w.walletClient) return; setLinking(true); try { await w.switchChain(56); await linkPqKey(w.walletClient, user); bump((n) => n + 1) } catch (e) { setMsg({ ok: false, text: errText(e) }) } finally { setLinking(false) } }} /> : empty(<T en="Connect a wallet to see your trade certificates." zh="连接钱包以查看交易证书。" />))
          : !k ? empty(<T en="Your open positions will show here once you connect and enable trading." zh="连接钱包并启用交易后，持仓会显示在这里。" />)
          : tab === 'pos' ? (a.data?.positions.length ? (
            <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, mt: 1 }}>
              <thead><tr>{[['Market', '市场'], ['Size', '数量'], ['Entry', '开仓价'], ['Mark', '标记价'], ['Liquidation', '强平价'], ['Margin', '保证金'], ['Profit', '盈亏'], ['', '']].map(([e, z], i) => <Box component="th" key={i} sx={th}><T en={e} zh={z} /></Box>)}</tr></thead>
              <tbody>{a.data.positions.map((p) => {
                const pm = marketOf(p.symbol)
                return (
                  <tr key={id(p)}>
                    <Box component="td" sx={cell}>{pm ? <Box component={Link} to={`/trade/${pm.ticker}`} sx={{ color: t.color.text, fontWeight: 600 }}>{pm.name}</Box> : p.symbol} <Box component="span" sx={{ color: p.side === 'LONG' ? t.color.up : t.color.red }}>{p.side === 'LONG' ? <T en="Long" zh="多" /> : <T en="Short" zh="空" />} {p.lev}x</Box></Box>
                    <Box component="td" sx={cell}>{p.qty}</Box><Box component="td" sx={cell}>{price(p.entry)}</Box><Box component="td" sx={cell}>{price(p.mark)}</Box><Box component="td" sx={cell}>{p.liq > 0 ? price(p.liq) : '-'}</Box><Box component="td" sx={cell}>{usd2(p.margin)}</Box>
                    <Box component="td" sx={{ ...cell, color: p.pnl >= 0 ? t.color.up : t.color.red }}>{p.pnl >= 0 ? '+' : ''}{usd2(p.pnl)}</Box>
                    <Box component="td" sx={{ ...cell, pr: 0, textAlign: 'right' }}><Button disabled={!!closing} onClick={() => close(p)} sx={{ ...Lt, height: 32, fontSize: 13, px: 1.5 } as object}>{closing === id(p) ? <T en="Closing…" zh="平仓中…" /> : <T en="Close" zh="平仓" />}</Button></Box>
                  </tr>
                )
              })}</tbody>
            </Box>
          ) : empty(<T en="No open positions." zh="暂无持仓。" />))
          : fills.data?.length ? (
            <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, mt: 1 }}>
              <thead><tr>{[['Time', '时间'], ['Side', '方向'], ['Price', '价格'], ['Size', '数量'], ['Realised', '已实现盈亏'], ['Fee', '手续费']].map(([e, z]) => <Box component="th" key={e} sx={th}><T en={e} zh={z} /></Box>)}</tr></thead>
              <tbody>{fills.data.map((f) => <tr key={f.id}><Box component="td" sx={cell}>{new Date(f.time).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</Box><Box component="td" sx={{ ...cell, color: f.side === 'BUY' ? t.color.up : t.color.red }}>{f.side === 'BUY' ? <T en="Buy" zh="买入" /> : <T en="Sell" zh="卖出" />}</Box><Box component="td" sx={cell}>{price(+f.price)}</Box><Box component="td" sx={cell}>{f.qty}</Box><Box component="td" sx={cell}>{usd2(+f.realizedPnl)}</Box><Box component="td" sx={cell}>{+(+f.commission).toFixed(4)} {f.commissionAsset}</Box></tr>)}</tbody>
            </Box>
          ) : empty(<T en={`No trades in ${m.name} yet.`} zh={`还没有${m.zh}的交易。`} />)}
      </Box>
    </Panel>
  )
}

export default function TradePage() {
  const { ticker } = useParams()
  const m = marketOf(ticker)
  const { account } = useWallet()
  const [v, bump] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- v re-reads the key after it is made or revoked
  const k = useMemo(() => tradingKey(account?.address), [account?.address, v])
  const s = usePerpStats().data?.[m?.symbol ?? '']
  if (!m) return <Navigate to="/markets" replace />
  const meta = (label: string, value: ReactNode) => <span>{label} <Box component="b" sx={{ color: t.color.text, fontWeight: 500 }}>{value}</Box></span>
  return (
    <Box sx={{ maxWidth: 1560, mx: 'auto', px: { xs: gutter.xs, sm: gutter.sm, lg: '32px' }, pt: { xs: 2, md: 3 } }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) 360px' }, columnGap: 4, rowGap: 2.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <MarketPicker m={m} />
          <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 1.5, mt: 0.5 }}>
            <Typography sx={{ ...num, fontSize: { xs: 34, md: 44 }, fontWeight: 600, letterSpacing: '-0.035em', lineHeight: 1.1 }}>{s ? price(s.mark) : '-'}</Typography>
            <Typography component="span" sx={{ ...num, fontSize: 15 }}><Pct v={s?.change} /> <Box component="span" sx={{ color: t.color.textMuted }}>24h</Box></Typography>
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.75, mb: 2.5 }}>
            {PERP_MARKETS.filter((x) => x.region === m.region && x.symbol !== m.symbol).slice(0, 4).map((x) => (
              <Box key={x.symbol} component={Link} to={`/trade/${x.ticker}`} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, height: 32, px: 1.25, borderRadius: '8px', background: t.color.tile, color: t.color.text, textDecoration: 'none', fontSize: 13, fontWeight: 600, '&:hover': { background: t.color.chip } }}>
                <Avatar src={x.logo} sx={{ width: 18, height: 18, background: '#fff' }}>{x.ticker[0]}</Avatar>{x.ticker}
              </Box>
            ))}
            <Box sx={{ ...num, display: 'flex', flexWrap: 'wrap', columnGap: 2, fontSize: 12, color: t.color.textMuted, ml: { lg: 'auto' } }}>
              {meta(tr('Index', '指数'), s ? price(s.index) : '-')}{meta(tr('Funding', '资金费率'), s ? `${(s.funding * 100).toFixed(4)}%` : '-')}{meta(tr('24h volume', '24小时成交额'), s?.volume != null ? usd2(s.volume) : '-')}
            </Box>
          </Box>
          <ChartPanel m={m} />
        </Box>
        <Box sx={{ gridRow: { md: 'span 2' }, display: 'grid', gap: 1.5, alignContent: 'start' }}>
          <Movers m={m} />
          <Ticket m={m} k={k} refreshKey={() => bump((n) => n + 1)} />
        </Box>
        <Positions m={m} k={k} forget={() => bump((n) => n + 1)} />
      </Box>
      <Typography sx={{ mt: 2, fontSize: 12, color: t.color.textMuted, maxWidth: 820 }}>
        <T en="A perpetual contract on Aster, not a share. Fuller charges nothing on these trades and never holds your money: your deposit goes to your own account in Aster’s vault contract. Leverage can cost you all of your margin." zh="这是 Aster 上的永续合约，不是股票。富乐不收取交易费用，也不持有您的资金：存款进入您在 Aster 金库合约中的账户。杠杆可能让您损失全部保证金。" />
      </Typography>
    </Box>
  )
}

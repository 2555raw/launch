// Buy or sell a share token without leaving Xenetra: a live quote, then the wallet signs an exact approval and the swap.
import { useEffect, useState, type ReactNode } from 'react'
import { Avatar, Box, Button, Dialog, IconButton, InputBase, Typography } from '@mui/material'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { formatUnits, parseUnits, type Address } from 'viem'
import { t } from '../theme/tokens'
import { Bt, Ct } from '../theme/styles'
import { T, tr } from '../lib/i18n'
import { ChartPanel } from './ChartPanel'
import { useWallet } from './WalletProvider'
import { errText } from '../lib/perpFormat'
import { balanceOf, getQuote, runSwap, SLIPPAGE, USDT } from '../lib/swap'
import type { Phase } from '../lib/bsc'
import type { SpotToken } from '../lib/spot'

const num = { fontVariantNumeric: 'tabular-nums' } as const
const PREVIEW = '0x000000000000000000000000000000000000dEaD' as Address
const fmt = (v: bigint, d = 4) => (+formatUnits(v, 18)).toLocaleString('en-US', { maximumFractionDigits: d })
const usd = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const parse = (s: string) => { try { const v = parseUnits(s.replace(/,/g, '').trim() || '0', 18); return v > 0n ? v : 0n } catch { return 0n } }

function useDebounced<T>(v: T, ms: number) {
  const [d, setD] = useState(v)
  useEffect(() => { const i = setTimeout(() => setD(v), ms); return () => clearTimeout(i) }, [v, ms])
  return d
}

function Line({ k, v }: { k: ReactNode; v: ReactNode }) {
  return <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, fontSize: 13, borderTop: `1px solid ${t.color.border}` }}><Box sx={{ color: t.color.textMuted }}>{k}</Box><Box sx={{ ...num, textAlign: 'right' }}>{v}</Box></Box>
}

export function SwapDialog({ s, side: initial, amount: start, onClose }: { s: SpotToken; side: 'buy' | 'sell'; amount?: string; onClose: () => void }) {
  const w = useWallet(), qc = useQueryClient()
  const user = w.account?.address
  const [side, setSide] = useState(initial)
  const [text, setText] = useState(start ?? '')
  const [phase, setPhase] = useState<Phase>('idle')
  const [msg, setMsg] = useState<{ ok: boolean; text: string; hash?: string } | null>(null)
  const from = { chainId: 56, address: side === 'buy' ? USDT : s.token }, to = { chainId: 56, address: side === 'buy' ? s.token : USDT }
  const fromSym = side === 'buy' ? 'USDT' : s.symbol, toSym = side === 'buy' ? s.symbol : 'USDT'
  const amount = parse(text), debounced = useDebounced(amount, 450)
  const bal = useQuery({ queryKey: ['bal', from.address, user], enabled: !!user, queryFn: () => balanceOf(from, user!), refetchInterval: 20_000 })
  const quote = useQuery({
    queryKey: ['swap-quote', from.address, to.address, debounced.toString()], enabled: debounced > 0n, retry: 0, refetchInterval: 20_000, staleTime: 15_000,
    queryFn: ({ signal }) => getQuote(from, to, debounced, PREVIEW, signal),
  })
  const busy = phase !== 'idle' && phase !== 'done'
  const short = user && bal.data != null && amount > bal.data
  const q = amount > 0n && debounced === amount ? quote.data : undefined
  const perShare = q ? (side === 'buy' ? q.fromUsd / +formatUnits(q.toAmount, 18) : q.toUsd / +formatUnits(q.fromAmount, 18)) : 0
  const cost = q && q.fromUsd > 0 ? Math.max(0, (q.fromUsd - q.toUsd) / q.fromUsd) : 0

  const go = async () => {
    if (!w.account || !w.walletClient) { w.openWalletMenu(); return }
    setMsg(null)
    try {
      // A fresh quote for this wallet, checked again, right before signing.
      const fresh = await getQuote(from, to, amount, w.account.address)
      const r = await runSwap({ walletClient: w.walletClient, account: w.account, switchChain: w.switchChain, onPhase: setPhase }, fresh)
      setMsg({ ok: true, hash: r.hash, text: tr(`Done: you received ${fmt(r.received ?? fresh.toAmount)} ${toSym}.`, `完成：您收到了 ${fmt(r.received ?? fresh.toAmount)} ${toSym}。`) })
      setText('')
      void qc.invalidateQueries({ queryKey: ['spot-balances'] }); void qc.invalidateQueries({ queryKey: ['bal'] })
    } catch (e) {
      const m = e instanceof Error && e.message === 'NO_ROUTE' ? tr('No route for this amount right now. Try a smaller amount, or again in a minute.', '此金额暂时没有可用路线。请尝试更小的金额，或稍后再试。') : errText(e)
      setMsg({ ok: false, text: m })
    } finally { setPhase((p) => (p === 'done' ? 'done' : 'idle')) }
  }

  const label = phase === 'switching' ? tr('Switching to BNB Chain…', '切换到 BNB Chain…')
    : phase === 'approving' ? tr(`Approve ${fromSym} in your wallet…`, `请在钱包中授权 ${fromSym}…`)
    : phase === 'confirming' ? tr('Confirm the swap in your wallet…', '请在钱包中确认兑换…')
    : phase === 'pending' ? tr('Waiting for BNB Chain…', '等待 BNB Chain 确认…')
    : !user ? tr('Connect wallet', '连接钱包')
    : side === 'buy' ? tr(`Buy ${s.symbol}`, `买入 ${s.symbol}`) : tr(`Sell ${s.symbol}`, `卖出 ${s.symbol}`)

  return (
    <Dialog open onClose={busy ? undefined : onClose} aria-labelledby="swap-title" maxWidth={false} slotProps={{ paper: { sx: { ...Ct, width: { xs: 420, md: 1040 }, maxWidth: 'calc(100vw - 24px)', maxHeight: 'calc(100dvh - 24px)', m: 1.5, p: 2.5 } } }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) 380px' }, gap: { xs: 2.5, md: 3.5 } }}>
      <Box sx={{ order: { xs: 2, md: 0 }, minWidth: 0 }}>
        <Typography sx={{ fontSize: 13, color: t.color.textMuted, mb: 1 }}><T en={`${s.m.name} share price`} zh={`${s.m.zh} 股价`} /></Typography>
        <ChartPanel m={s.m} height={{ xs: 220, md: 400 }} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Avatar src={s.m.logo} alt="" sx={{ width: 34, height: 34, background: '#fff', border: `1px solid ${t.color.border}` }}>{s.m.ticker[0]}</Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography id="swap-title" sx={{ fontSize: 17, fontWeight: 600 }}>{tr(s.m.name, s.m.zh)}</Typography>
          <Typography sx={{ fontSize: 12, color: t.color.textLabel }}>{s.symbol} · Ondo · BNB Chain</Typography>
        </Box>
        <IconButton aria-label={tr('Close', '关闭')} onClick={onClose} disabled={busy} sx={{ color: t.color.textMuted }}>✕</IconButton>
      </Box>

      <Box role="tablist" sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0.5, p: 0.5, mt: 2, borderRadius: '10px', background: t.color.tile }}>
        {(['buy', 'sell'] as const).map((k) => (
          <Box key={k} component="button" type="button" role="tab" aria-selected={side === k} disabled={busy} onClick={() => { setSide(k); setText(''); setMsg(null) }}
            sx={{ all: 'unset', textAlign: 'center', py: 1, borderRadius: '8px', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: side === k ? '#fff' : t.color.textMuted, background: side === k ? (k === 'buy' ? t.color.up : t.color.red) : 'transparent', '&:focus-visible': { outline: `2px solid ${t.color.accent}` } }}>
            {k === 'buy' ? <T en="Buy" zh="买入" /> : <T en="Sell" zh="卖出" />}
          </Box>
        ))}
      </Box>

      <Typography component="label" htmlFor="swap-amount" sx={{ display: 'block', mt: 2, mb: 0.75, fontSize: 13, color: t.color.textMuted }}>{side === 'buy' ? <T en="You pay" zh="支付" /> : <T en="You sell" zh="卖出数量" />}</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.75, height: 56, borderRadius: '10px', background: t.color.tile, border: `1px solid ${short ? t.color.red : 'transparent'}` }}>
        <InputBase id="swap-amount" value={text} disabled={busy} onChange={(e) => { if (/^[0-9]*[.,]?[0-9]*$/.test(e.target.value)) setText(e.target.value.replace(',', '.')) }} placeholder="0.00" inputProps={{ inputMode: 'decimal', autoComplete: 'off' }} sx={{ flex: 1, fontSize: 24, ...num }} />
        {user && bal.data != null && bal.data > 0n && <Box component="button" type="button" onClick={() => setText(formatUnits(bal.data!, 18))} sx={{ all: 'unset', cursor: 'pointer', fontSize: 12, fontWeight: 600, px: 1, py: 0.5, borderRadius: '6px', background: t.color.chip }}>Max</Box>}
        <Box sx={{ fontSize: 14, fontWeight: 600 }}>{fromSym}</Box>
      </Box>
      <Typography sx={{ mt: 0.75, fontSize: 12, color: short ? t.color.red : t.color.textLabel, ...num }}>
        {user ? <>{tr('In your wallet: ', '钱包余额：')}{bal.data != null ? `${fmt(bal.data)} ${fromSym}` : '…'}</> : <T en="Connect a wallet to swap." zh="连接钱包后即可兑换。" />}
      </Typography>

      <Box sx={{ mt: 2 }}>
        <Typography sx={{ fontSize: 13, color: t.color.textMuted }}><T en="You get, about" zh="预计获得" /></Typography>
        <Typography sx={{ fontSize: 26, fontWeight: 600, ...num, minHeight: 36 }}>
          {amount === 0n ? '-' : q ? <>{fmt(q.toAmount, side === 'buy' ? 6 : 2)} <Box component="span" sx={{ fontSize: 15 }}>{toSym}</Box></> : quote.isError ? '-' : '…'}
        </Typography>
        {quote.isError && amount > 0n && debounced === amount && <Typography role="alert" sx={{ fontSize: 13, color: t.color.red }}>{(quote.error as Error).message === 'NO_ROUTE' ? tr('No route for this amount right now.', '此金额暂时没有可用路线。') : errText(quote.error)}</Typography>}
      </Box>

      {q && (
        <Box sx={{ mt: 1.5 }}>
          <Line k={<T en="Price per share" zh="每股价格" />} v={usd(perShare)} />
          <Line k={<T en={`At least, with ${SLIPPAGE * 100}% slippage`} zh={`最少获得（${SLIPPAGE * 100}% 滑点）`} />} v={`${fmt(q.toAmountMin, side === 'buy' ? 6 : 2)} ${toSym}`} />
          <Line k={<T en="Total cost of the swap" zh="兑换总成本" />} v={`${(cost * 100).toFixed(2)}% · ${tr('fee', '手续费')} ${usd(q.feeUsd)} · gas ${usd(q.gasUsd)}`} />
          <Line k={<T en="Route" zh="路线" />} v={`LI.FI · ${q.toolName}`} />
        </Box>
      )}

      <Button fullWidth disabled={busy || (!!user && (amount === 0n || !!short || !q))} onClick={() => void go()} sx={{ ...Bt, mt: 2.5, height: 48, fontSize: 15 } as object}>{label}</Button>
      {msg && (
        <Typography role={msg.ok ? 'status' : 'alert'} sx={{ mt: 1.5, fontSize: 13, color: msg.ok ? t.color.up : t.color.red }}>
          {msg.text}{msg.hash && <> <Box component="a" href={`https://bscscan.com/tx/${msg.hash}`} target="_blank" rel="noopener noreferrer" sx={{ color: t.color.text }}>BscScan ↗</Box></>}
        </Typography>
      )}
      <Typography sx={{ mt: 2, fontSize: 11.5, lineHeight: 1.6, color: t.color.textLabel }}>
        <T en="Your wallet approves only this amount and signs the swap itself; Xenetra never holds your funds and adds no fee. LI.FI charges 0.25%. Ondo tokens are not offered to US persons or in some other countries." zh="您的钱包只授权本次金额并亲自签署兑换；先拓从不持有您的资金，也不额外收费。LI.FI 收取 0.25%。Ondo 代币不向美国人士及部分其他国家提供。" />
      </Typography>
      </Box>
      </Box>
    </Dialog>
  )
}

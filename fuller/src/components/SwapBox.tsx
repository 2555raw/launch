// The Swap and Bridge card: pick what to pay with and what to get, see a live quote, and sign with your own wallet.
// Swap stays on BNB Chain; Bridge brings funds from another chain into BNB Chain.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Avatar, Box, Button, Dialog, IconButton, InputBase, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { formatUnits, parseUnits, type Address } from 'viem'
import { t } from '../theme/tokens'
import { Bt, Ct } from '../theme/styles'
import { T, tr } from '../lib/i18n'
import { useWallet } from './WalletProvider'
import { errText } from '../lib/perpFormat'
import { BRIDGE_CHAINS, BRIDGE_FROM, BRIDGE_TO, BSC_TOKENS, chainLogo, chainOf, isNative, type Token } from '../lib/chains'
import { balanceOf, getQuote, runSwap, scanUrl, SLIPPAGE, type Result } from '../lib/swap'
import type { Phase } from '../lib/bsc'
import { ChevronDownIcon } from './icons'

const num = { fontVariantNumeric: 'tabular-nums' } as const
const PREVIEW = '0x000000000000000000000000000000000000dEaD' as Address
const fmt = (v: bigint, d: number, max = 6) => (+formatUnits(v, d)).toLocaleString('en-US', { maximumFractionDigits: max })
const usd = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const parse = (s: string, d: number) => { try { const v = parseUnits(s.replace(/,/g, '').trim() || '0', d); return v > 0n ? v : 0n } catch { return 0n } }
const reserve = (tk: Token) => (!isNative(tk) ? 0n : tk.symbol === 'POL' ? 10n ** 18n : 3n * 10n ** 15n)
const tname = (tk: Token) => tr(tk.name, tk.zh ?? tk.name)

function useDebounced<V>(v: V, ms: number) {
  const [d, setD] = useState(v)
  useEffect(() => { const i = setTimeout(() => setD(v), ms); return () => clearTimeout(i) }, [v, ms])
  return d
}

function Line({ k, v }: { k: ReactNode; v: ReactNode }) {
  return <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, fontSize: 13, borderTop: `1px solid ${t.color.border}` }}><Box sx={{ color: t.color.textMuted }}>{k}</Box><Box sx={{ ...num, textAlign: 'right' }}>{v}</Box></Box>
}

const pill = { all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 0.75, height: 36, pl: 0.75, pr: 1, borderRadius: '999px', background: t.color.page, border: `1px solid ${t.color.border}`, fontSize: 14, fontWeight: 600, flexShrink: 0, '&:hover': { background: t.color.hover }, '&:focus-visible': { outline: `2px solid ${t.color.accent}` }, '&:disabled': { cursor: 'default' } } as const

function Picker<I>({ open, title, items, render, keyOf, search, onPick, onClose }: { open: boolean; title: ReactNode; items: I[]; render: (i: I) => ReactNode; keyOf: (i: I) => string; search?: (i: I) => string; onPick: (i: I) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const list = search && q ? items.filter((i) => search(i).toLowerCase().includes(q.toLowerCase())) : items
  return (
    <Dialog open={open} onClose={onClose} aria-label={typeof title === 'string' ? title : undefined} slotProps={{ paper: { sx: { ...Ct, width: 380, maxWidth: 'calc(100vw - 24px)', maxHeight: '75vh', m: 1.5, p: 2 } } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}><Box sx={{ flex: 1, fontSize: 16, fontWeight: 600 }}>{title}</Box><IconButton aria-label={tr('Close', '关闭')} onClick={onClose} sx={{ color: t.color.textMuted }}>✕</IconButton></Box>
      {search && <InputBase autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Search name or symbol', '搜索名称或代号')} inputProps={{ 'aria-label': tr('Search', '搜索') }} sx={{ width: '100%', height: 40, px: 1.5, mb: 1, borderRadius: '8px', background: t.color.tile, fontSize: 14 }} />}
      <Box sx={{ overflowY: 'auto', mx: -1 }}>
        {list.map((i) => (
          <Box key={keyOf(i)} component="button" type="button" onClick={() => { onPick(i); onClose(); setQ('') }} sx={{ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.25, width: '100%', px: 1, py: 1, borderRadius: '8px', '&:hover, &:focus-visible': { background: t.color.hover } }}>{render(i)}</Box>
        ))}
        {list.length === 0 && <Box sx={{ p: 1, fontSize: 13, color: t.color.textMuted }}><T en="Nothing found." zh="未找到。" /></Box>}
      </Box>
    </Dialog>
  )
}

const TokenRow = ({ tk }: { tk: Token }) => (
  <>
    <Avatar src={tk.logo} alt="" sx={{ width: 30, height: 30, background: '#fff', border: `1px solid ${t.color.border}` }}>{tk.symbol[0]}</Avatar>
    <Box sx={{ minWidth: 0 }}><Box sx={{ fontSize: 14, fontWeight: 600 }}>{tk.symbol}</Box><Box sx={{ fontSize: 12, color: t.color.textLabel }}>{tname(tk)}{tk.share ? ` · ${tr('Share token', '股票代币')}` : ''}</Box></Box>
  </>
)

function Side({ label, chainId, onChain, tk, onToken, children, note }: { label: ReactNode; chainId: number; onChain?: () => void; tk: Token; onToken?: () => void; children: ReactNode; note?: ReactNode }) {
  const c = chainOf(chainId)
  return (
    <Box sx={{ p: 1.75, borderRadius: '12px', background: t.color.tile }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>{label}</Typography>
        <Box component="button" type="button" disabled={!onChain} onClick={onChain} aria-label={onChain ? tr(`Chain: ${c.name}. Change`, `链：${c.zh}。更改`) : undefined}
          sx={{ ...pill, height: 28, fontSize: 12, fontWeight: 500, background: 'transparent', border: 'none', pl: 0.5, '&:disabled': { cursor: 'default', '&:hover': { background: 'transparent' } } }}>
          <Box component="img" src={chainLogo(chainId)} alt="" sx={{ width: 16, height: 16, borderRadius: '50%' }} />{tr(c.name, c.zh)}{onChain && <ChevronDownIcon size={14} />}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
        <Box component="button" type="button" disabled={!onToken} onClick={onToken} aria-label={onToken ? tr(`Token: ${tk.symbol}. Change`, `代币：${tk.symbol}。更改`) : undefined} sx={pill}>
          <Avatar src={tk.logo} alt="" sx={{ width: 24, height: 24, background: '#fff' }}>{tk.symbol[0]}</Avatar>{tk.symbol}{onToken && <ChevronDownIcon size={14} />}
        </Box>
      </Box>
      {note && <Box sx={{ mt: 0.75, fontSize: 12, color: t.color.textLabel, ...num }}>{note}</Box>}
    </Box>
  )
}

export function ModeTabs({ mode }: { mode: 'swap' | 'bridge' | 'send' }) {
  return (
    <Box role="tablist" sx={{ display: 'inline-flex', gap: 0.5, p: 0.5, mb: 2, borderRadius: '10px', background: t.color.tile }}>
        {([['swap', '/swap', 'Swap', '兑换'], ['bridge', '/bridge', 'Bridge', '跨链'], ['send', '/send', 'Send', '发送']] as const).map(([k, to, en, zh]) => (
          <Box key={k} component={Link} to={to} role="tab" aria-selected={mode === k} sx={{ px: 2, py: 0.75, borderRadius: '8px', fontSize: 14, fontWeight: 600, textDecoration: 'none', color: mode === k ? t.color.onButton : t.color.textMuted, background: mode === k ? t.color.button : 'transparent' }}>{tr(en, zh)}</Box>
        ))}
      </Box>
  )
}

export function SwapBox({ mode }: { mode: 'swap' | 'bridge' }) {
  const w = useWallet(), qc = useQueryClient()
  const user = w.account?.address
  const bridge = mode === 'bridge'
  const [srcChain, setSrcChain] = useState(42161)
  const fromList = bridge ? BRIDGE_FROM[srcChain] : BSC_TOKENS
  const toList = bridge ? BRIDGE_TO : BSC_TOKENS
  const [fromTk, setFrom] = useState<Token>(() => (bridge ? BRIDGE_FROM[42161][1] : BSC_TOKENS[1]))
  const [toTk, setTo] = useState<Token>(() => (bridge ? BRIDGE_TO[1] : BSC_TOKENS.find((x) => x.symbol === new URLSearchParams(location.search).get('to')) ?? BSC_TOKENS[0]))
  const [pick, setPick] = useState<'from' | 'to' | 'chain' | null>(null)
  const [text, setText] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const [msg, setMsg] = useState<{ ok: boolean; text: ReactNode } | null>(null)
  const [sent, setSent] = useState<{ hash: string; result?: Result } | null>(null)

  const amount = parse(text, fromTk.decimals), debounced = useDebounced(amount, 450)
  const from = { chainId: fromTk.chainId, address: fromTk.address }, to = { chainId: toTk.chainId, address: toTk.address }
  const bal = useQuery({ queryKey: ['bal', from.chainId, from.address, user], enabled: !!user, queryFn: () => balanceOf(from, user!), refetchInterval: 20_000 })
  const toBal = useQuery({ queryKey: ['bal', to.chainId, to.address, user], enabled: !!user, queryFn: () => balanceOf(to, user!), refetchInterval: 20_000 })
  const same = fromTk.chainId === toTk.chainId && fromTk.address === toTk.address
  const quote = useQuery({
    queryKey: ['quote', from.chainId, from.address, to.chainId, to.address, debounced.toString()], enabled: debounced > 0n && !same, retry: 0, refetchInterval: 20_000, staleTime: 15_000,
    queryFn: ({ signal }) => getQuote(from, to, debounced, PREVIEW, signal),
  })
  const busy = phase !== 'idle' && phase !== 'done'
  const short = !!user && bal.data != null && amount > bal.data
  const q = amount > 0n && debounced === amount && !same ? quote.data : undefined
  const cost = q && q.fromUsd > 0 ? Math.max(0, (q.fromUsd - q.toUsd) / q.fromUsd) : 0
  const rate = q ? +formatUnits(q.toAmount, toTk.decimals) / +formatUnits(q.fromAmount, fromTk.decimals) : 0
  const noRoute = quote.isError && (quote.error as Error).message === 'NO_ROUTE'

  const chooseChain = (id: number) => { setSrcChain(id); setFrom(BRIDGE_FROM[id].find((x) => x.symbol === fromTk.symbol) ?? BRIDGE_FROM[id][1] ?? BRIDGE_FROM[id][0]); setText(''); setMsg(null) }
  const flip = () => { setFrom(toTk); setTo(fromTk); setText(''); setMsg(null) }

  const go = async () => {
    if (!w.account || !w.walletClient) { w.openWalletMenu(); return }
    setMsg(null); setSent(null)
    try {
      const fresh = await getQuote(from, to, amount, w.account.address)
      const ctx = { walletClient: w.walletClient, account: w.account, switchChain: w.switchChain, onPhase: setPhase }
      const r = await runSwap({ ...ctx, onPhase: (p) => { setPhase(p); if (p === 'bridging') setSent({ hash: '' }) } }, fresh)
      setSent({ hash: r.hash, result: r })
      const got = `${fmt(r.received ?? fresh.toAmount, toTk.decimals)} ${toTk.symbol}`
      setMsg({ ok: r.status === 'done', text: r.status === 'refunded' ? tr('The bridge could not complete and refunded you on the source chain.', '跨链未能完成，资金已退回到源链。') : r.status === 'partial' ? tr(`Arrived on BNB Chain, partly in another token. Check your wallet.`, '已到达 BNB Chain，但部分为其他代币，请查看钱包。') : bridge ? tr(`Arrived: ${got} on BNB Chain.`, `已到账：BNB Chain 上 ${got}。`) : tr(`Done: you received ${got}.`, `完成：您收到了 ${got}。`) })
      setText('')
      void qc.invalidateQueries({ queryKey: ['bal'] }); void qc.invalidateQueries({ queryKey: ['spot-balances'] })
    } catch (e) {
      const m = e instanceof Error ? e.message : ''
      setMsg({ ok: false, text: m === 'NO_ROUTE' ? tr('No route for this amount right now. Try another amount, or again in a minute.', '此金额暂时没有可用路线。请尝试其他金额，或稍后再试。')
        : m === 'BRIDGE_FAILED' ? tr('The bridge reported a failure. Funds that did not move stay on the source chain; check the transaction on LI.FI.', '跨链报告失败。未转出的资金仍在源链上，请在 LI.FI 查看交易。')
        : m === 'BRIDGE_SLOW' ? tr('Still on its way. It can take longer at busy times; follow it on LI.FI.', '仍在路上。高峰时段可能更久，请在 LI.FI 跟踪。')
        : errText(e) })
    } finally { setPhase((p) => (p === 'done' ? 'done' : 'idle')) }
  }

  const src = chainOf(fromTk.chainId)
  const label = phase === 'switching' ? tr(`Switching to ${src.name}…`, `切换到 ${src.zh}…`)
    : phase === 'approving' ? tr(`Approve ${fromTk.symbol} in your wallet…`, `请在钱包中授权 ${fromTk.symbol}…`)
    : phase === 'confirming' ? tr('Confirm in your wallet…', '请在钱包中确认…')
    : phase === 'pending' ? tr(`Waiting for ${src.name}…`, `等待 ${src.zh} 确认…`)
    : phase === 'bridging' ? tr('Bridging to BNB Chain…', '正在跨链到 BNB Chain…')
    : !user ? tr('Connect wallet', '连接钱包')
    : amount === 0n ? tr('Enter an amount', '输入金额')
    : short ? tr(`Not enough ${fromTk.symbol}`, `${fromTk.symbol} 余额不足`)
    : bridge ? tr(`Bridge to BNB Chain`, '跨链到 BNB Chain') : tr('Swap', '兑换')

  const maxAmt = bal.data != null ? bal.data - reserve(fromTk) : 0n
  const tokenSearch = (tk: Token) => `${tk.symbol} ${tk.name} ${tk.zh ?? ''}`
  const groups = useMemo(() => (list: Token[]) => [...list.filter((x) => !x.share), ...list.filter((x) => x.share)], [])

  return (
    <Box sx={{ ...Ct, p: { xs: 2, sm: 2.5 }, borderRadius: '16px', width: '100%', maxWidth: 480 }}>
      <ModeTabs mode={mode} />

      <Side label={<T en="You pay" zh="支付" />} chainId={fromTk.chainId} onChain={bridge && !busy ? () => setPick('chain') : undefined} tk={fromTk} onToken={busy ? undefined : () => setPick('from')}
        note={user ? <>{tr('Balance: ', '余额：')}{bal.data != null ? `${fmt(bal.data, fromTk.decimals)} ${fromTk.symbol}` : '…'}{maxAmt > 0n && !busy && <Box component="button" type="button" onClick={() => setText(formatUnits(maxAmt, fromTk.decimals))} sx={{ all: 'unset', cursor: 'pointer', ml: 1, fontWeight: 600, color: t.color.text }}>Max</Box>}</> : undefined}>
        <InputBase value={text} disabled={busy} onChange={(e) => { if (/^[0-9]*[.,]?[0-9]*$/.test(e.target.value)) setText(e.target.value.replace(',', '.')) }} placeholder="0.00" inputProps={{ inputMode: 'decimal', autoComplete: 'off', 'aria-label': tr(`Amount of ${fromTk.symbol}`, `${fromTk.symbol} 数量`) }} sx={{ width: '100%', fontSize: 28, ...num, color: short ? t.color.red : t.color.text }} />
      </Side>

      <Box sx={{ display: 'grid', placeItems: 'center', my: -1.25, position: 'relative', zIndex: 1 }}>
        <Box component="button" type="button" disabled={bridge || busy} onClick={flip} aria-label={tr('Switch direction', '交换方向')} sx={{ all: 'unset', cursor: bridge ? 'default' : 'pointer', display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: '10px', background: t.color.page, border: `3px solid ${t.color.menu}`, color: t.color.text, fontSize: 16, '&:hover': { background: bridge ? t.color.page : t.color.hover } }}>↓</Box>
      </Box>

      <Side label={<T en="You get, about" zh="预计获得" />} chainId={toTk.chainId} tk={toTk} onToken={busy ? undefined : () => setPick('to')}
        note={user && toBal.data != null ? `${tr('Balance: ', '余额：')}${fmt(toBal.data, toTk.decimals)} ${toTk.symbol}` : undefined}>
        <Box sx={{ fontSize: 28, ...num, minHeight: 42, color: q ? t.color.text : t.color.textLabel, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {amount === 0n || same ? '0.00' : q ? fmt(q.toAmount, toTk.decimals) : quote.isError ? '-' : '…'}
        </Box>
      </Side>

      {same && amount > 0n && <Typography role="alert" sx={{ mt: 1, fontSize: 13, color: t.color.red }}><T en="Pick two different tokens." zh="请选择两种不同的代币。" /></Typography>}
      {quote.isError && amount > 0n && debounced === amount && <Typography role="alert" sx={{ mt: 1, fontSize: 13, color: t.color.red }}>{noRoute ? tr('No route for this amount right now.', '此金额暂时没有可用路线。') : errText(quote.error)}</Typography>}

      {q && (
        <Box sx={{ mt: 1.5 }}>
          <Line k={<T en="Rate" zh="汇率" />} v={`1 ${fromTk.symbol} ≈ ${rate.toLocaleString('en-US', { maximumFractionDigits: rate < 1 ? 8 : 4 })} ${toTk.symbol}`} />
          <Line k={<T en={`At least, with ${SLIPPAGE * 100}% slippage`} zh={`最少获得（${SLIPPAGE * 100}% 滑点）`} />} v={`${fmt(q.toAmountMin, toTk.decimals)} ${toTk.symbol}`} />
          <Line k={<T en="Total cost" zh="总成本" />} v={`${(cost * 100).toFixed(2)}% · ${tr('fees', '手续费')} ${usd(q.feeUsd)} · gas ${usd(q.gasUsd)}`} />
          {bridge && <Line k={<T en="Time, about" zh="预计时间" />} v={q.seconds < 60 ? tr('under a minute', '一分钟内') : tr(`${Math.ceil(q.seconds / 60)} min`, `${Math.ceil(q.seconds / 60)} 分钟`)} />}
          <Line k={<T en="Route" zh="路线" />} v={`LI.FI · ${q.toolName}`} />
        </Box>
      )}

      <Button fullWidth disabled={busy || (!!user && (amount === 0n || short || !q))} onClick={() => void go()} sx={{ ...Bt, mt: 2, height: 50, fontSize: 15 } as object}>{label}</Button>

      {phase === 'bridging' && <Typography role="status" sx={{ mt: 1.5, fontSize: 13, color: t.color.textSoft }}><T en="Sent. The bridge is moving your funds; you can leave this page, they will still arrive." zh="已发送。跨链桥正在转移您的资金；离开本页也不影响到账。" /></Typography>}
      {msg && (
        <Typography role={msg.ok ? 'status' : 'alert'} sx={{ mt: 1.5, fontSize: 13, color: msg.ok ? t.color.up : t.color.red }}>
          {msg.text}{sent?.hash && <> <Box component="a" href={bridge ? scanUrl(sent.hash) : `${src.explorer}/tx/${sent.hash}`} target="_blank" rel="noopener noreferrer" sx={{ color: t.color.text }}>{bridge ? 'LI.FI' : 'BscScan'} ↗</Box></>}
          {sent?.result?.destHash && <> · <Box component="a" href={`https://bscscan.com/tx/${sent.result.destHash}`} target="_blank" rel="noopener noreferrer" sx={{ color: t.color.text }}>BscScan ↗</Box></>}
        </Typography>
      )}

      <Picker open={pick === 'from'} title={<T en="Pay with" zh="支付代币" />} items={groups(fromList)} keyOf={(x) => x.address} search={tokenSearch} render={(tk) => <TokenRow tk={tk} />} onPick={(tk) => { if (!bridge && tk.address === toTk.address) setTo(fromTk); setFrom(tk); setText('') }} onClose={() => setPick(null)} />
      <Picker open={pick === 'to'} title={<T en="Get" zh="获得代币" />} items={groups(toList)} keyOf={(x) => x.address} search={tokenSearch} render={(tk) => <TokenRow tk={tk} />} onPick={(tk) => { if (!bridge && tk.address === fromTk.address) setFrom(toTk); setTo(tk) }} onClose={() => setPick(null)} />
      <Picker open={pick === 'chain'} title={<T en="Bridge from" zh="从哪条链跨链" />} items={BRIDGE_CHAINS} keyOf={(c) => String(c.id)} render={(c) => <><Box component="img" src={chainLogo(c.id)} alt="" sx={{ width: 28, height: 28, borderRadius: '50%' }} /><Box sx={{ fontSize: 14, fontWeight: 600 }}>{tr(c.name, c.zh)}</Box></>} onPick={(c) => chooseChain(c.id)} onClose={() => setPick(null)} />
    </Box>
  )
}

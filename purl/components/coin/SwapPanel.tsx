'use client'
import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { formatUnits, parseUnits, type Address } from 'viem'
import { useLang } from '@/lib/i18n'
import { useWallet, txError } from '@/lib/wallet'
import { CHAIN_ID, USDG, WETH, erc20Abi, explorerTx, publicClient, sameAddr } from '@/lib/chain'
import { approvalsNeeded, bestQuote, buildSwap, findRoutes, venueName, type Quote } from '@/lib/swap'
import { fmtAmount, fmtUsd } from '@/lib/format'
import type { Coin, PoolRow } from '@/lib/types'
import { TokenIcon } from '../TokenIcon'

type Tok = { address: Address; symbol: string; decimals: number; native?: boolean; image?: string | null }
const ETH: Tok = { address: WETH.address, symbol: 'ETH', decimals: 18, native: true }
const USD: Tok = { address: USDG.address, symbol: 'USDG', decimals: 6 }
const SLIPS = [0.5, 1, 3]

function useDecimals(addr: Address | null) {
  return useQuery({
    queryKey: ['dec', addr],
    enabled: !!addr,
    staleTime: Infinity,
    queryFn: () => publicClient.readContract({ address: addr!, abi: erc20Abi, functionName: 'decimals' }).then(Number),
  })
}

export type Trade = { t: number; side: 'buy' | 'sell'; price: number; amount: number; paid: number; paySym: string; hash: string; address?: string; avatar?: string | null; name?: string | null }

export function SwapPanel({ coin, pools, onTrade }: { coin: Coin; pools: PoolRow[]; onTrade?: (t: Trade) => void }) {
  const { L } = useLang()
  const w = useWallet()
  const qc = useQueryClient()
  const isEth = coin.id === 'eth'
  const coinAddr = (isEth ? WETH.address : coin.id) as Address
  const dec = useDecimals(isEth ? null : coinAddr)
  const asset: Tok | null = isEth ? ETH : dec.data != null ? { address: coinAddr, symbol: coin.symbol, decimals: dec.data, image: coin.image } : null
  const others = [ETH, USD].filter((t) => !sameAddr(t.address, coinAddr))
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [otherIdx, setOtherIdx] = useState(0)
  const other = others[Math.min(otherIdx, others.length - 1)]
  const [amount, setAmount] = useState('')
  const [slip, setSlip] = useState(1)
  const [status, setStatus] = useState<{ kind: 'idle' } | { kind: 'busy'; msg: string } | { kind: 'done'; hash: string } | { kind: 'error'; msg: string }>({ kind: 'idle' })

  const tin = side === 'buy' ? other : asset
  const tout = side === 'buy' ? asset : other
  useEffect(() => setStatus({ kind: 'idle' }), [side, otherIdx, coin.id])

  const amountIn = useMemo(() => {
    if (!tin || !amount) return 0n
    try {
      return parseUnits(amount.replace(',', '.'), tin.decimals)
    } catch {
      return -1n
    }
  }, [amount, tin])

  const routes = useQuery({
    queryKey: ['routes', tin?.address, tout?.address, pools.length],
    enabled: !!tin && !!tout,
    staleTime: 120_000,
    queryFn: () => findRoutes(tin!.address, tout!.address, pools),
  })
  const quote = useQuery({
    queryKey: ['quote', tin?.address, tin?.native, tout?.address, tout?.native, amountIn.toString()],
    enabled: !!routes.data && amountIn > 0n,
    refetchInterval: 15_000,
    queryFn: () => bestQuote(routes.data!, amountIn, !!tin?.native, !!tout?.native, w.address),
    placeholderData: (p) => p,
  })

  const bal = useQuery({
    queryKey: ['bal', w.address, tin?.address, tin?.native],
    enabled: !!w.address && !!tin,
    refetchInterval: 20_000,
    queryFn: () =>
      tin!.native
        ? publicClient.getBalance({ address: w.address! })
        : (publicClient.readContract({ address: tin!.address, abi: erc20Abi, functionName: 'balanceOf', args: [w.address!] }) as Promise<bigint>),
  })

  const q: Quote | null | undefined = amountIn > 0n ? quote.data : null
  const out = q && tout ? Number(formatUnits(q.amountOut, tout.decimals)) : 0
  const minOut = q ? (q.amountOut * BigInt(Math.round((100 - slip) * 100))) / 10000n : 0n
  const usdIn = tin ? (Number(amount) || 0) * (tin.symbol === 'USDG' ? 1 : tin.native ? coinPrice(pools, 'eth', coin) : coin.priceUsd) : 0
  const insufficient = bal.data != null && amountIn > 0n && amountIn > bal.data
  const noRoute = routes.data && routes.data.length === 0
  const busy = status.kind === 'busy'

  async function swap() {
    if (!tin || !tout || !q || amountIn <= 0n) return
    try {
      let account = w.address
      if (!account) account = await w.connect()
      if (!account) return
      setStatus({ kind: 'busy', msg: L('Switching to Robinhood Chain…', '正在切换到 Robinhood Chain…') })
      await w.ensureChain()
      const wc = w.client()
      if (!tin.native) {
        for (const step of await approvalsNeeded(q.route, tin.address, account, amountIn)) {
          setStatus({ kind: 'busy', msg: step.label === 'permit2' ? L(`Allow the Uniswap router to use ${tin.symbol}…`, `允许 Uniswap 路由使用 ${tin.symbol}…`) : L(`Approve ${tin.symbol} in your wallet…`, `请在钱包中授权 ${tin.symbol}…`) })
          const h = await wc.sendTransaction({ account, chain: wc.chain, to: step.tx.to, data: step.tx.data, value: 0n })
          setStatus({ kind: 'busy', msg: L('Waiting for the approval to land…', '等待授权上链…') })
          await publicClient.waitForTransactionReceipt({ hash: h })
        }
      }
      const fresh = (await bestQuote([q.route], amountIn, !!tin.native, !!tout.native, account)) ?? q
      const min = (fresh.amountOut * BigInt(Math.round((100 - slip) * 100))) / 10000n
      const tx = buildSwap(fresh.route, amountIn, min, account, !!tin.native, !!tout.native)
      setStatus({ kind: 'busy', msg: L('Confirm the swap in your wallet…', '请在钱包中确认兑换…') })
      const hash = await wc.sendTransaction({ account, chain: wc.chain, to: tx.to, data: tx.data, value: tx.value })
      setStatus({ kind: 'busy', msg: L('Waiting for the block…', '等待出块…') })
      const r = await publicClient.waitForTransactionReceipt({ hash })
      if (r.status !== 'success') throw new Error(L('The swap reverted: the price moved past your slippage. Try again or raise it.', '兑换被回滚：价格变动超出滑点。请重试或提高滑点。'))
      setStatus({ kind: 'done', hash })
      const got = Number(formatUnits(fresh.amountOut, tout.decimals)), paid = Number(formatUnits(amountIn, tin.decimals))
      const coinAmt = side === 'buy' ? got : paid
      onTrade?.({ t: Math.floor(Date.now() / 1000), side, price: coin.priceUsd, amount: coinAmt, paid: side === 'buy' ? paid : got, paySym: other.symbol, hash })
      setAmount('')
      qc.invalidateQueries({ queryKey: ['bal'] })
    } catch (e) {
      setStatus({ kind: 'error', msg: txError(e, L) })
    }
  }

  const label = !w.address
    ? L('Connect wallet', '连接钱包')
    : !asset
      ? L('Loading…', '加载中…')
      : noRoute
        ? L('No route for this pair', '该交易对无可用路径')
        : amountIn < 0n
          ? L('Enter a valid amount', '请输入有效数量')
          : amountIn === 0n
            ? L('Enter an amount', '输入数量')
            : insufficient
              ? L(`Not enough ${tin?.symbol}`, `${tin?.symbol} 余额不足`)
              : quote.isFetching && !q
                ? L('Finding the best price…', '正在寻找最优价格…')
                : !q
                  ? L('No liquidity for this size', '该数量流动性不足')
                  : w.chainId !== CHAIN_ID
                    ? L('Switch network and swap', '切换网络并兑换')
                    : side === 'buy'
                      ? L(`Buy ${coin.symbol}`, `买入 ${coin.symbol}`)
                      : L(`Sell ${coin.symbol}`, `卖出 ${coin.symbol}`)
  const disabled = busy || (!!w.address && (!asset || !q || amountIn <= 0n || insufficient))

  const pct = (p: number) => {
    if (bal.data == null || !tin) return
    let v = (bal.data * BigInt(p)) / 100n
    if (tin.native && p === 100) v = v > 2n * 10n ** 14n ? v - 2n * 10n ** 14n : 0n // keep a little ETH for gas
    setAmount(formatUnits(v, tin.decimals))
  }

  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[0.04] p-1">
        {(['buy', 'sell'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSide(s)}
            className={`h-9 rounded-lg text-[13px] font-semibold transition-colors ${side === s ? (s === 'buy' ? 'bg-[#22c55e]/15 text-[#4ade80]' : 'bg-[#ef4444]/15 text-[#f87171]') : 'text-mute hover:text-cream'}`}
          >
            {s === 'buy' ? L('Buy', '买入') : L('Sell', '卖出')}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-line bg-ink/50 p-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px] text-mute">
          <span>{L('You pay', '你支付')}</span>
          {bal.data != null && tin && (
            <button onClick={() => pct(100)} className="num hover:text-cream">
              {L('Balance', '余额')} {fmtAmount(Number(formatUnits(bal.data, tin.decimals)), 6)}
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <input
            inputMode="decimal"
            placeholder="0.0"
            value={amount}
            onChange={(e) => /^[0-9]*[.,]?[0-9]*$/.test(e.target.value) && setAmount(e.target.value)}
            className="num min-w-0 flex-1 bg-transparent text-[24px] font-medium text-cream outline-none placeholder:text-dim"
            aria-label={L('Amount to pay', '支付数量')}
          />
          {side === 'buy' ? <TokSelect toks={others} idx={otherIdx} onPick={setOtherIdx} /> : <TokBadge t={asset ?? { ...ETH, symbol: coin.symbol }} image={coin.image} />}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="num text-[11px] text-dim">{usdIn > 0 ? `≈ ${fmtUsd(usdIn)}` : ''}</span>
          {w.address && (
            <span className="flex gap-1">
              {[25, 50, 100].map((p) => (
                <button key={p} onClick={() => pct(p)} className="rounded-md border border-line px-1.5 py-0.5 text-[10.5px] text-mute hover:text-cream">
                  {p === 100 ? 'MAX' : `${p}%`}
                </button>
              ))}
            </span>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-line bg-ink/50 p-3">
        <div className="mb-1.5 text-[11px] text-mute">{L('You receive', '你收到')}</div>
        <div className="flex items-center gap-2">
          <div className={`num min-w-0 flex-1 truncate text-[24px] font-medium ${out ? 'text-cream' : 'text-dim'}`}>{out ? fmtAmount(out, 6) : '0.0'}</div>
          {side === 'sell' ? <TokSelect toks={others} idx={otherIdx} onPick={setOtherIdx} /> : <TokBadge t={asset ?? { ...ETH, symbol: coin.symbol }} image={coin.image} />}
        </div>
      </div>

      <div className="flex items-center justify-between text-[11.5px] text-mute">
        <span>{L('Max slippage', '最大滑点')}</span>
        <span className="flex gap-1">
          {SLIPS.map((s) => (
            <button key={s} onClick={() => setSlip(s)} className={`rounded-md px-2 py-0.5 ${slip === s ? 'bg-white/[0.08] text-cream' : 'hover:text-cream'}`}>
              {s}%
            </button>
          ))}
        </span>
      </div>
      {q && tout && tin && (
        <div className="grid gap-1 text-[11.5px] text-mute">
          <Row k={L('Rate', '汇率')} v={`1 ${tin.symbol} = ${fmtAmount(out / Number(amount.replace(',', '.')), 6)} ${tout.symbol}`} />
          <Row k={L('Minimum received', '最少收到')} v={`${fmtAmount(Number(formatUnits(minOut, tout.decimals)), 6)} ${tout.symbol}`} />
          <Row k={L('Route', '路径')} v={`${[q.route.hops[0].tokenIn, ...q.route.hops.map((h) => h.tokenOut)].map((a) => symOf(a, coin)).join(' → ')} · ${[...new Set(q.route.hops.map((h) => venueName[h.venue]))].join(' + ')}`} />
        </div>
      )}

      <button
        onClick={() => (w.address ? swap() : w.connect())}
        disabled={disabled}
        className={`h-11 rounded-xl text-[14px] font-semibold transition-opacity disabled:opacity-40 ${side === 'buy' ? 'bg-[#22c55e] text-black' : 'bg-[#ef4444] text-white'}`}
      >
        {busy ? (status as any).msg : label}
      </button>
      {status.kind === 'done' && (
        <a href={explorerTx(status.hash)} target="_blank" rel="noopener noreferrer" className="text-center text-[12px] text-[#4ade80] hover:underline">
          {L('Swap confirmed. View on the explorer ↗', '兑换已确认。在浏览器中查看 ↗')}
        </a>
      )}
      {status.kind === 'error' && <p className="text-center text-[12px] text-ember-soft">{status.msg}</p>}
      <p className="text-[10.5px] leading-relaxed text-dim">
        {L(
          'Swaps go straight to the official Uniswap (Universal Router) or Aerodrome router on Robinhood Chain, whichever pays more. PURL never holds your funds: your wallet shows and signs every transaction.',
          '兑换直接通过 Robinhood Chain 上官方的 Uniswap（Universal Router）或 Aerodrome 路由完成，自动选择收到更多的一方。PURL 从不托管你的资金：每笔交易都由你的钱包显示并签名。',
        )}
      </p>
    </div>
  )
}

function coinPrice(pools: PoolRow[], _id: string, coin: Coin) {
  const p = pools.find((x) => sameAddr(x.base, WETH.address))
  return p?.basePriceUsd || (coin.id === 'eth' ? coin.priceUsd : 0)
}
const symOf = (a: string, coin: Coin) => (sameAddr(a, WETH.address) ? (coin.id === 'eth' ? 'ETH' : 'WETH') : sameAddr(a, USDG.address) ? 'USDG' : sameAddr(a, '0x117cc2133c37B721F49dE2A7a74833232B3B4C0C') && coin.symbol !== 'SPY' ? 'SPY' : coin.symbol)

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span>{k}</span>
      <span className="num truncate text-cream/90">{v}</span>
    </div>
  )
}

function TokBadge({ t, image }: { t: Tok; image?: string | null }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-white/[0.04] py-1 pl-1 pr-3 text-[13px] font-semibold text-cream">
      <TokenIcon src={t.native ? '/logos/eth.svg' : (image ?? null)} symbol={t.symbol} size={22} />
      {t.symbol}
    </span>
  )
}

function TokSelect({ toks, idx, onPick }: { toks: Tok[]; idx: number; onPick: (i: number) => void }) {
  if (toks.length === 1) return <TokBadge t={toks[0]} />
  return (
    <span className="flex shrink-0 gap-1 rounded-full border border-line bg-white/[0.04] p-0.5">
      {toks.map((t, i) => (
        <button key={t.symbol} onClick={() => onPick(i)} className={`rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${i === idx ? 'bg-white/[0.1] text-cream' : 'text-mute hover:text-cream'}`}>
          {t.symbol}
        </button>
      ))}
    </span>
  )
}

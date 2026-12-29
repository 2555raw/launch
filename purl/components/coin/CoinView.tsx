'use client'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { useWallet } from '@/lib/wallet'
import { useQueryClient } from '@tanstack/react-query'
import { api, useFeed, useMe } from '@/lib/community'
import { explorerToken, explorerTx, geckoPool, sameAddr } from '@/lib/chain'
import { fmtAmount, fmtPct, fmtPrice, fmtUsd } from '@/lib/format'
import type { PoolRow } from '@/lib/types'
import { TokenIcon } from '../TokenIcon'
import { PriceChart } from './PriceChart'
import { SwapPanel, type Trade } from './SwapPanel'
import { CoinAlerts } from './CoinAlerts'


export function CoinView({ id }: { id: string }) {
  const { L } = useLang()
  const m = useMarket()
  const w = useWallet()
  const me = useMe()
  const qc = useQueryClient()
  const coin = m.data?.coins.find((c) => c.id.toLowerCase() === id.toLowerCase())
  const poolMap = useMemo(() => new Map((m.data?.pools ?? []).map((p) => [p.address, p])), [m.data])
  const pools = useMemo(() => (coin ? (coin.pools.map((a) => poolMap.get(a)).filter(Boolean) as PoolRow[]).sort((a, b) => b.liquidityUsd - a.liquidityUsd) : []), [coin, poolMap])
  const [poolAddr, setPoolAddr] = useState<string | null>(null)
  const pool = pools.find((p) => p.address === poolAddr) ?? pools[0]
  const coinAddr = coin?.id === 'eth' ? null : coin?.id
  const token: 'base' | 'quote' = !pool ? 'base' : coin?.id === 'eth' ? (pool.baseSymbol.toUpperCase().includes('ETH') ? 'base' : 'quote') : sameAddr(pool.base, coinAddr ?? '') ? 'base' : 'quote'

  const [toast, setToast] = useState<Trade | null>(null)
  const [pending, setPending] = useState<Trade[]>([])
  const feed = useFeed({ kind: 'trade', coin: coin?.id.toLowerCase(), limit: 200 }, 10000)
  const trades = useMemo<Trade[]>(() => {
    const saved = (feed.data?.posts ?? []).map((p) => ({ t: p.at, side: (p.side ?? 'buy') as Trade['side'], price: p.price ?? 0, amount: p.amount ?? 0, paid: p.paid ?? 0, paySym: p.paySym ?? '', hash: p.tx ?? '', address: p.address, avatar: p.avatar, name: p.name || (p.handle ? '@' + p.handle : null) }))
    const have = new Set(saved.map((t) => t.hash.toLowerCase()))
    return [...saved, ...pending.filter((t) => !have.has(t.hash.toLowerCase()))]
  }, [feed.data, pending])
  const onTrade = useCallback(
    (t: Trade) => {
      const mine = { ...t, address: w.address ?? undefined, avatar: me.data?.profile?.avatar ?? null, name: me.data?.profile?.name || null }
      setPending((p) => [...p, mine])
      setToast(mine)
      // The server reads the swap back from the chain before it goes in the global feed.
      api.send('/api/trades', 'POST', { hash: t.hash }).then(() => qc.invalidateQueries({ queryKey: ['feed'] })).catch(() => {})
    },
    [w.address, me.data, qc],
  )
  useEffect(() => {
    if (!toast) return
    const h = setTimeout(() => setToast(null), 9000)
    return () => clearTimeout(h)
  }, [toast])

  if (!coin)
    return (
      <div className="wrap py-16 text-center text-[13px] text-mute">
        {m.isLoading ? L('Loading…', '加载中…') : L('This asset is not listed.', '该资产未收录。')}{' '}
        {!m.isLoading && (
          <Link href="/markets" className="text-cream underline">
            {L('Back to markets', '返回市场')}
          </Link>
        )}
      </div>
    )

  const chg = coin.change['24h']
  return (
    <div className="wrap pb-16 pt-6">
      <Link href="/markets" className="text-[12px] text-mute hover:text-cream">
        ← {L('Markets', '市场')}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <TokenIcon src={coin.image} symbol={coin.symbol} size={44} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-cream">{coin.symbol}</h1>
              {coin.isStock && <span className="rounded bg-yarn-lime/15 px-1.5 py-px text-[10px] font-medium text-yarn-lime">{L('STOCK', '股票')}</span>}
            </div>
            <div className="text-[12.5px] text-mute">{coin.name}</div>
          </div>
          <div className="ml-4">
            <div className="num text-[26px] font-semibold text-cream">${fmtPrice(coin.priceUsd)}</div>
            <div className={`num text-[12.5px] ${chg == null ? 'text-dim' : chg >= 0 ? 'text-[#4ade80]' : 'text-ember-soft'}`}>{fmtPct(chg)} · 24h</div>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <CoinAlerts coin={coin} />
          <Stat k={L('Volume 24h', '24h 交易量')} v={fmtUsd(coin.volume['24h'])} />
          <Stat k={L('Liquidity', '流动性')} v={fmtUsd(coin.liquidityUsd)} />
          <Stat k={L('Swaps 24h', '24h 成交')} v={String(coin.swaps['24h'])} />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="h-[440px] min-w-0 sm:h-[560px]">{pool ? <PriceChart pool={pool.address} token={token} symbol={coin.symbol} trades={trades} image={coin.image} /> : <div className="card grid h-full place-items-center text-mute">{L('No pool to chart.', '没有可绘制的池子。')}</div>}</div>
        <SwapPanel coin={coin} pools={m.data?.pools ?? []} onTrade={onTrade} />
      </div>

      <div className="card mt-4 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.1em] text-mute">{L('Pools', '池子')}</h2>
          {coinAddr && (
            <a href={explorerToken(coinAddr)} target="_blank" rel="noopener noreferrer" className="chip font-mono">
              {coinAddr.slice(0, 10)}…{coinAddr.slice(-6)} ↗
            </a>
          )}
        </div>
        <div className="grid gap-1.5">
          {pools.map((p) => (
            <button
              key={p.address}
              onClick={() => setPoolAddr(p.address)}
              className={`flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border px-3 py-2 text-left text-[11.5px] transition-colors ${p.address === pool?.address ? 'border-white/25 bg-white/[0.05]' : 'border-line bg-ink-2 hover:bg-white/[0.03]'}`}
            >
              <span className="min-w-[150px] font-medium text-cream">{p.name}</span>
              <span className="text-mute">{p.dexName}</span>
              <span className="num text-mute">
                {L('vol', '量')} {fmtUsd(p.volume['24h'])}
              </span>
              <span className="num text-mute">
                {L('liq', '流动性')} {fmtUsd(p.liquidityUsd)}
              </span>
              <span className="ml-auto text-[10.5px] text-mute">{p.address === pool?.address ? L('Charted', '图表中') : L('Chart this pool', '查看此池图表')}</span>
              <a href={geckoPool(p.address)} onClick={(e) => e.stopPropagation()} target="_blank" rel="noopener noreferrer" className="chip">
                GeckoTerminal ↗
              </a>
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div role="status" className="fixed bottom-14 right-5 z-[60] w-[320px] animate-rise overflow-hidden rounded-2xl border border-line bg-ink-2/95 shadow-[0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur">
          <div className={`h-[3px] ${toast.side === 'buy' ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`} />
          <div className="flex gap-3 p-4">
            <div className="relative">
              <TokenIcon src={coin.image} symbol={coin.symbol} size={40} />
              <span className={`absolute -bottom-1 -right-1 grid h-[18px] w-[18px] place-items-center rounded-full border-2 border-ink-2 ${toast.side === 'buy' ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`}>
                <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="black" strokeWidth="2.4"><path d="M2 6.5l2.5 2.5L10 3.5" /></svg>
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-cream">{toast.side === 'buy' ? L('Purchase complete', '购买成功') : L('Sale complete', '卖出成功')}</div>
              <div className="num mt-0.5 text-[12.5px] text-cream/90">
                {toast.side === 'buy' ? '+' : '−'}
                {fmtAmount(toast.amount, 4)} {coin.symbol}
              </div>
              <div className="num text-[11.5px] text-mute">
                {toast.side === 'buy' ? L('Paid', '支付') : L('Received', '收到')} {fmtAmount(toast.paid, 6)} {toast.paySym}
              </div>
              <a href={explorerTx(toast.hash)} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-block text-[11.5px] text-[#4ade80] hover:underline">
                {L('View transaction ↗', '查看交易 ↗')}
              </a>
            </div>
            <button onClick={() => setToast(null)} aria-label={L('Close', '关闭')} className="self-start text-mute hover:text-cream">
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-mute">{k}</div>
      <div className="num mt-0.5 text-[15px] font-semibold text-[#f2c66d]">{v}</div>
    </div>
  )
}

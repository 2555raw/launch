'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Address } from 'viem'
import { POSITION_MANAGER, USDG, erc20Abi, explorerAddr, positionManagerAbi, publicClient, shortAddr } from '@/lib/chain'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { useWallet } from '@/lib/wallet'
import { orient, positionUsd, usePositions } from '@/lib/positions'
import { fmtAmount, fmtInt, fmtPrice, fmtUsd } from '@/lib/format'
import { KnitAvatar, KnitBanner } from '../Knit'

export function Profile({ address }: { address: Address }) {
  const { L } = useLang()
  const w = useWallet()
  const m = useMarket()
  const [copied, setCopied] = useState(false)
  const mine = w.address?.toLowerCase() === address.toLowerCase()
  const info = useQuery({
    queryKey: ['profile', address],
    refetchInterval: 30_000,
    queryFn: async () => {
      const [eth, nonce, usdg, nfts] = await Promise.all([
        publicClient.getBalance({ address }),
        publicClient.getTransactionCount({ address }),
        publicClient.readContract({ address: USDG.address, abi: erc20Abi, functionName: 'balanceOf', args: [address] }),
        publicClient.readContract({ address: POSITION_MANAGER, abi: positionManagerAbi, functionName: 'balanceOf', args: [address] }),
      ])
      return { eth: Number(eth) / 1e18, nonce, usdg: Number(usdg) / 1e6, nfts: Number(nfts) }
    },
  })
  const pos = usePositions(address)
  const open = (pos.data ?? []).filter((p) => p.liquidity > 0n)
  const value = open.reduce((s, p) => s + positionUsd(p, m.data).value, 0)
  const i = info.data

  async function share() {
    const url = location.href
    if (navigator.share) await navigator.share({ title: 'PURL', url }).catch(() => {})
    else {
      await navigator.clipboard?.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }
  }

  return (
    <div className="wrap pt-[88px] sm:pt-[96px]">
      <div className="card overflow-hidden">
        <KnitBanner seed={address} className="h-[150px] w-full sm:h-[190px]" />
        <div className="relative px-5 pb-5">
          <KnitAvatar seed={address} size={88} className="-mt-11 rounded-xl ring-4 ring-ink-2" />
          <div className="absolute right-5 top-4 flex gap-2">
            <button onClick={share} className="btn-ghost">
              {copied ? L('Link copied', '链接已复制') : L('Share', '分享')}
            </button>
            <a href={explorerAddr(address)} target="_blank" rel="noopener noreferrer" className="btn-ghost">
              {L('Explorer', '浏览器')} ↗
            </a>
          </div>
          <h1 className="mt-3 text-[24px] font-semibold tracking-[-0.03em]">{mine ? L('You', '你') : shortAddr(address)}</h1>
          <p className="num mt-1 break-all text-[11.5px] text-mute">{address}</p>
        </div>
        <dl className="grid grid-cols-2 border-t border-line sm:grid-cols-5">
          {[
            [L('ETH', 'ETH'), i ? fmtAmount(i.eth) : '—'],
            ['USDG', i ? fmtAmount(i.usdg, 2) : '—'],
            [L('Transactions sent', '已发送交易'), i ? fmtInt(i.nonce) : '—'],
            [L('Position NFTs', '仓位 NFT'), i ? fmtInt(i.nfts) : '—'],
            [L('In open positions', '持仓价值'), pos.data ? fmtUsd(value) : '—'],
          ].map(([k, v], idx) => (
            <div key={k} className={`border-line p-4 ${idx < 4 ? 'sm:border-r' : ''} ${idx % 2 === 0 ? 'border-r sm:border-r' : ''} border-b sm:border-b-0`}>
              <dt className="text-[10px] font-medium uppercase tracking-[0.08em] text-mute">{k}</dt>
              <dd className="num mt-1 text-[15px]">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <section className="card mt-4 p-4" aria-labelledby="pp-title">
        <div className="flex items-center justify-between">
          <h2 id="pp-title" className="card-title">{L('Open positions', '持仓')}</h2>
          {mine && (
            <Link href="/positions" className="text-[11.5px] text-violet-soft underline underline-offset-4">
              {L('Manage', '管理')}
            </Link>
          )}
        </div>
        {pos.isLoading ? (
          <div className="mt-3 h-24 animate-pulse rounded-lg bg-ink-3" />
        ) : !open.length ? (
          <p className="py-8 text-center text-[12.5px] text-mute">{L('No open Uniswap v3 positions on Robinhood Chain.', '在 Robinhood Chain 上没有 Uniswap v3 持仓。')}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line text-[12px]">
            {open.slice(0, 30).map((p) => (
              <li key={String(p.id)} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="font-medium">
                  {orient(p).base.symbol.replace('WETH', 'ETH')} / {orient(p).quote.symbol.replace('WETH', 'ETH')} <span className="num text-dim">#{String(p.id)}</span>
                </span>
                <span className="num text-mute">
                  {fmtPrice(orient(p).lower)} – {fmtPrice(orient(p).upper)}
                </span>
                <span className={`text-[10.5px] ${p.inRange ? 'text-yarn-lime' : 'text-mute'}`}>{p.inRange ? L('In range', '区间内') : L('Out of range', '区间外')}</span>
                <span className="num">{fmtUsd(positionUsd(p, m.data).value, 2)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

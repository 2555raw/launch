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
import { KnitBanner } from '../Knit'
import { useQueryClient } from '@tanstack/react-query'
import { api, displayName, useFeed, useMe, type CommunityProfile } from '@/lib/community'
import { Avatar } from '../community/Avatar'
import { PostItem } from '../community/PostItem'
import { ProfileEditor } from '../community/ProfileEditor'

export function Profile({ address }: { address: Address }) {
  const { L } = useLang()
  const w = useWallet()
  const m = useMarket()
  const [copied, setCopied] = useState(false)
  const [editing, setEditing] = useState(false)
  const [tab, setTab] = useState<'activity' | 'positions'>('activity')
  const qc = useQueryClient()
  const me = useMe()
  const cp = useQuery({
    queryKey: ['cprofile', address.toLowerCase()],
    queryFn: () => api.get<{ profile: CommunityProfile | null; stats: { posts: number; trades: number } }>(`/api/profile?address=${address}`),
  })
  const feed = useFeed({ address: address.toLowerCase(), limit: 60 }, 10000)
  const prof = cp.data?.profile ?? null
  const signedIn = me.data?.address === address.toLowerCase()
  async function signOut() {
    await api.send('/api/auth/logout', 'POST', {})
    qc.invalidateQueries({ queryKey: ['me'] })
  }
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
    <div className="wrap pt-6 sm:pt-8">
      <div className="card overflow-hidden">
        {prof?.header ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={prof.header} alt="" className="h-[170px] w-full object-cover sm:h-[260px]" />
        ) : (
          <KnitBanner seed={address} className="h-[150px] w-full sm:h-[210px]" />
        )}
        <div className="relative px-5 pb-5">
          <Avatar src={prof?.avatar} seed={address} size={96} className="-mt-12 rounded-xl ring-4 ring-ink-2" />
          <div className="absolute right-5 top-4 flex gap-2">
            <button onClick={share} className="btn-ghost">
              {copied ? L('Link copied', '链接已复制') : L('Share', '分享')}
            </button>
            {signedIn ? (
              <>
                <button onClick={signOut} className="btn-ghost">
                  {L('Sign out', '退出')}
                </button>
                <button onClick={() => setEditing(true)} className="h-9 rounded-lg bg-white px-4 text-[13px] font-semibold text-black">
                  {L('Edit profile', '编辑资料')}
                </button>
              </>
            ) : (
              <a href={explorerAddr(address)} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                {L('Explorer', '浏览器')} ↗
              </a>
            )}
          </div>
          <h1 className="mt-3 flex items-center gap-3 text-[24px] font-semibold tracking-[-0.03em]">
            {prof ? displayName({ ...prof, address }) : mine ? L('You', '你') : shortAddr(address)}
            {mine && (
              <span className="flex items-center gap-1.5 text-[12px] font-medium tracking-normal text-mute">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" /> {L('Online now', '在线')}
              </span>
            )}
          </h1>
          {prof?.handle && <p className="text-[13px] text-mute">@{prof.handle}</p>}
          {prof?.bio && <p className="mt-2 max-w-[640px] whitespace-pre-wrap text-[13.5px] text-cream/90">{prof.bio}</p>}
          <p className="num mt-2 break-all text-[11.5px] text-mute">{address}</p>
          {mine && !signedIn && (
            <Link href="/community" className="mt-3 inline-block text-[12px] text-[#4ade80] hover:underline">
              {L('Sign in on Community to add a name, photo and header →', '在社区登录即可添加名称、头像和横幅 →')}
            </Link>
          )}
        </div>
        <dl className="grid grid-cols-2 border-t border-line sm:grid-cols-5">
          {[
            [L('ETH', 'ETH'), i ? fmtAmount(i.eth) : '—'],
            ['USDG', i ? fmtAmount(i.usdg, 2) : '—'],
            [L('Posts', '帖子'), cp.data ? fmtInt(cp.data.stats.posts) : '—'],
            [L('PURL trades', 'PURL 交易'), cp.data ? fmtInt(cp.data.stats.trades) : '—'],
            [L('In open positions', '持仓价值'), pos.data ? fmtUsd(value) : '—'],
          ].map(([k, v], idx) => (
            <div key={k} className={`border-line p-4 ${idx < 4 ? 'sm:border-r' : ''} ${idx % 2 === 0 ? 'border-r sm:border-r' : ''} border-b sm:border-b-0`}>
              <dt className="text-[10px] font-medium uppercase tracking-[0.08em] text-mute">{k}</dt>
              <dd className="num mt-1 text-[15px]">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="card mt-4 overflow-hidden p-0">
        <div className="flex gap-5 border-b border-line px-4" role="tablist">
          {(
            [
              ['activity', L('Activity', '动态')],
              ['positions', L('Positions', '仓位')],
            ] as const
          ).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px border-b-2 py-3 text-[12.5px] font-semibold ${tab === k ? 'border-white text-cream' : 'border-transparent text-mute hover:text-cream'}`}>
              {label}
            </button>
          ))}
        </div>
        {tab === 'activity' &&
          (!feed.data?.posts.length ? (
            <p className="py-12 text-center text-[12.5px] text-mute">{feed.isLoading ? L('Loading…', '加载中…') : L('No posts or PURL trades yet.', '还没有帖子或 PURL 交易。')}</p>
          ) : (
            <ul>
              {feed.data.posts.map((p) => (
                <PostItem key={p.id} p={p} />
              ))}
            </ul>
          ))}
      </div>
      {tab === 'positions' && (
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
      )}
      {editing && <ProfileEditor address={address.toLowerCase()} profile={prof} onClose={() => setEditing(false)} />}
    </div>
  )
}

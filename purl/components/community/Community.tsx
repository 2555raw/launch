'use client'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLang } from '@/lib/i18n'
import { useWallet, txError } from '@/lib/wallet'
import { api, displayName, useFeed, useMe, useSignIn, type CommunityPost } from '@/lib/community'
import { fmtAmount, fmtInt } from '@/lib/format'
import { Avatar } from './Avatar'
import { PostItem } from './PostItem'
import { ProfileEditor } from './ProfileEditor'

type Tab = 'all' | 'trade' | 'post' | 'reported'

export function Community() {
  const { L } = useLang()
  const w = useWallet()
  const me = useMe()
  const signIn = useSignIn()
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab>('all')
  const [limit, setLimit] = useState(40)
  const feed = useFeed(tab === 'reported' ? { reported: '1', limit } : { kind: tab === 'all' ? undefined : tab, limit })
  const all = useFeed({ limit: 200 }, 15000)
  const [text, setText] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const addr = me.data?.address ?? null
  const enabled = me.data?.enabled !== false

  const stats = useMemo(() => {
    const ps = all.data?.posts ?? []
    const day = Date.now() / 1000 - 86400
    const recent = ps.filter((p) => p.at > day)
    return {
      trades: recent.filter((p) => p.kind === 'trade').length,
      posts: recent.filter((p) => p.kind === 'post').length,
      wallets: new Set(recent.map((p) => p.address)).size,
      buys: recent.filter((p) => p.side === 'buy').length,
      sells: recent.filter((p) => p.side === 'sell').length,
    }
  }, [all.data])
  const active = useMemo(() => {
    const seen = new Map<string, CommunityPost>()
    for (const p of all.data?.posts ?? []) if (!seen.has(p.address)) seen.set(p.address, p)
    return [...seen.values()].slice(0, 6)
  }, [all.data])

  async function doSignIn() {
    setErr(null)
    try {
      await signIn()
    } catch (e) {
      setErr(txError(e, L))
    }
  }
  async function post() {
    if (!text.trim()) return
    setBusy(true)
    setErr(null)
    try {
      await api.send('/api/feed', 'POST', { body: text })
      setText('')
      qc.invalidateQueries({ queryKey: ['feed'] })
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const posts = feed.data?.posts ?? []
  return (
    <div className="wrap pb-16 pt-6">
      <div className="card overflow-hidden p-0">
        <div className="relative px-6 pb-5 pt-6">
          <div className="pointer-events-none absolute -top-24 right-10 h-56 w-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(74,222,128,0.10),transparent)]" />
          <h1 className="text-[28px] font-semibold tracking-[-0.03em]">{L('Community', '社区')}</h1>
          <p className="mt-1.5 text-[13px] text-mute">{L('One global room for Robinhood Chain: every swap made on PURL lands here, next to what people say about it.', 'Robinhood Chain 的全球聊天室：在 PURL 上完成的每一笔兑换都会出现在这里，旁边是大家的讨论。')}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {addr ? (
              <Link href={`/profile/${addr}`} className="h-9 rounded-lg bg-white px-4 text-[13px] font-semibold leading-9 text-black">
                {L('My profile', '我的主页')}
              </Link>
            ) : (
              <button onClick={doSignIn} disabled={!enabled} className="h-9 rounded-lg bg-white px-4 text-[13px] font-semibold text-black disabled:opacity-50">
                {w.address ? L('Sign in with wallet', '用钱包登录') : L('Connect and sign in', '连接并登录')}
              </button>
            )}
            <Link href="/markets" className="h-9 rounded-lg border border-line px-4 text-[13px] font-semibold leading-9 text-cream hover:bg-white/[0.04]">
              {L('Token market', '代币市场')}
            </Link>
          </div>
        </div>
        <dl className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
          {[
            [L('Swaps, 24h', '24h 兑换'), fmtInt(stats.trades)],
            [L('Buys / sells, 24h', '24h 买 / 卖'), `${stats.buys} / ${stats.sells}`],
            [L('Posts, 24h', '24h 帖子'), fmtInt(stats.posts)],
            [L('Active wallets, 24h', '24h 活跃钱包'), fmtInt(stats.wallets)],
          ].map(([k, v], i) => (
            <div key={k} className={`border-line px-5 py-3.5 ${i < 3 ? 'sm:border-r' : ''} ${i % 2 === 0 ? 'border-r' : ''} ${i < 2 ? 'border-b' : ''} sm:border-b-0`}>
              <dt className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-mute">{k}</dt>
              <dd className="num mt-1 text-[15px] font-semibold text-[#f2c66d]">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {!enabled && <p className="mt-4 rounded-xl border border-line bg-ink-2 px-4 py-3 text-[12.5px] text-mute">{L('Community storage is being set up. Posts and profiles will appear here shortly.', '社区存储正在配置中，帖子和资料稍后就会出现。')}</p>}

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="card overflow-hidden p-0">
          <div className="flex gap-3 border-b border-line p-4">
            <Avatar src={me.data?.profile?.avatar} seed={addr ?? w.address ?? '0x0'} size={38} className="rounded-[10px]" />
            <div className="min-w-0 flex-1">
              <textarea
                value={text}
                maxLength={500}
                rows={2}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && addr && post()}
                placeholder={addr ? L('Say something to everyone on Robinhood Chain…', '对 Robinhood Chain 上的所有人说点什么…') : L('Sign in with your wallet to post.', '用钱包登录后即可发帖。')}
                disabled={!addr}
                className="w-full resize-none rounded-lg border border-line bg-ink/50 px-3 py-2.5 text-[13.5px] text-cream outline-none placeholder:text-dim focus:border-white/20 disabled:opacity-60"
              />
              <div className="mt-2 flex items-center justify-end gap-3">
                {err && <span className="mr-auto text-[12px] text-ember-soft">{err}</span>}
                <span className="num text-[11px] text-dim">{text.length} / 500</span>
                {addr ? (
                  <button onClick={post} disabled={busy || !text.trim()} className="h-8 rounded-lg bg-white px-4 text-[12.5px] font-semibold text-black disabled:opacity-40">
                    {L('Post', '发布')}
                  </button>
                ) : (
                  <button onClick={doSignIn} disabled={!enabled} className="h-8 rounded-lg bg-white px-4 text-[12.5px] font-semibold text-black disabled:opacity-40">
                    {L('Sign in', '登录')}
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-5 border-b border-line px-4" role="tablist">
            {(
              [
                ['all', L('All', '全部')],
                ['trade', L('Trades', '交易')],
                ['post', L('Posts', '帖子')],
                ...(me.data?.admin ? [['reported', L('Reported', '被举报')]] : []),
              ] as [Tab, string][]
            ).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => (setTab(k), setLimit(40))} className={`-mb-px border-b-2 py-2.5 text-[12.5px] font-semibold transition-colors ${tab === k ? 'border-white text-cream' : 'border-transparent text-mute hover:text-cream'}`}>
                {label}
              </button>
            ))}
            <span className="ml-auto flex items-center gap-1.5 text-[11px] text-mute">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#22c55e]" /> {L('Live', '实时')}
            </span>
          </div>
          {feed.isLoading ? (
            <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-white/[0.03]" />)}</div>
          ) : !posts.length ? (
            <p className="px-4 py-14 text-center text-[13px] text-mute">
              {tab === 'post' ? L('No posts yet. Be the first to say something.', '还没有帖子，来发第一条吧。') : L('No swaps yet. Buy any asset from its chart page and it shows up here.', '还没有兑换。在任意资产的图表页买入后就会出现在这里。')}
            </p>
          ) : (
            <ul>
              {posts.map((p) => (
                <PostItem key={p.id} p={p} />
              ))}
            </ul>
          )}
          {posts.length >= limit && (
            <div className="p-4 text-center">
              <button onClick={() => setLimit((l) => l + 40)} className="h-8 rounded-lg border border-line px-4 text-[12.5px] font-semibold text-cream hover:bg-white/[0.04]">
                {L('Load more', '加载更多')}
              </button>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <div className="card p-4">
            {addr ? (
              <div className="flex items-center gap-3">
                <Avatar src={me.data?.profile?.avatar} seed={addr} size={42} className="rounded-[10px]" />
                <div className="min-w-0 flex-1">
                  <Link href={`/profile/${addr}`} className="block truncate text-[13.5px] font-semibold hover:underline">
                    {displayName({ ...(me.data?.profile ?? {}), address: addr })}
                  </Link>
                  {me.data?.profile?.handle && <div className="truncate text-[12px] text-mute">@{me.data.profile.handle}</div>}
                  <div className="num text-[11px] text-dim">
                    {addr.slice(0, 6)}…{addr.slice(-4)}
                  </div>
                </div>
                <button onClick={() => setEditing(true)} className="h-8 rounded-lg border border-line px-3 text-[12px] font-semibold hover:bg-white/[0.04]">
                  {L('Edit', '编辑')}
                </button>
              </div>
            ) : (
              <div>
                <div className="text-[13.5px] font-semibold">{L('Make your profile', '创建你的资料')}</div>
                <p className="mt-1 text-[12px] leading-relaxed text-mute">{L('Sign a message with your wallet (no gas, no transaction) to pick a name, a photo and a header. Your trades then show with your face, here and on the charts.', '用钱包签名一条消息（无需 gas，不是交易）即可设置名称、头像和横幅。之后你的交易会带着你的头像出现在这里和图表上。')}</p>
                <button onClick={doSignIn} disabled={!enabled} className="mt-3 h-9 w-full rounded-lg bg-white text-[13px] font-semibold text-black disabled:opacity-50">
                  {w.address ? L('Sign in with wallet', '用钱包登录') : L('Connect and sign in', '连接并登录')}
                </button>
              </div>
            )}
          </div>
          <div className="card p-0">
            <h2 className="border-b border-line px-4 py-3 text-[11px] font-medium uppercase tracking-[0.1em] text-mute">{L('Recently active', '最近活跃')}</h2>
            {!active.length ? (
              <p className="px-4 py-6 text-[12px] text-mute">{L('Nobody yet.', '暂无。')}</p>
            ) : (
              <ul>
                {active.map((p) => (
                  <li key={p.address}>
                    <Link href={`/profile/${p.address}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.02]">
                      <Avatar src={p.avatar} seed={p.address} size={30} className="rounded-lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-semibold">{displayName(p)}</span>
                        <span className="block truncate text-[11px] text-mute">{p.kind === 'trade' ? `${p.side === 'buy' ? L('Bought', '买入') : L('Sold', '卖出')} ${fmtAmount(p.amount ?? 0, 3)}` : L('Posted', '发帖')}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
      {editing && addr && <ProfileEditor address={addr} profile={me.data?.profile ?? null} onClose={() => setEditing(false)} />}
    </div>
  )
}

'use client'
import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { useWallet } from '@/lib/wallet'
import { pushInbox, useAlerts, useFollows } from '@/lib/alerts'
import { displayName, type CommunityPost } from '@/lib/community'
import { fmtAmount, fmtPrice } from '@/lib/format'

/** Runs in the background on every page: fires price alerts and tells you when someone trades a coin you follow. */
export function AlertWatcher() {
  const { L } = useLang()
  const m = useMarket()
  const w = useWallet()
  const [alerts, setAlerts] = useAlerts()
  const [follows] = useFollows()

  useEffect(() => {
    if (!m.data || !alerts.length) return
    const price = new Map(m.data.coins.map((c) => [c.id, c.priceUsd]))
    const fired = alerts.filter((a) => {
      const p = price.get(a.coin)
      return p != null && p > 0 && (a.dir === 'above' ? p >= a.price : p <= a.price)
    })
    if (!fired.length) return
    for (const a of fired)
      pushInbox({
        id: `alert-${a.id}`,
        title: L(`${a.symbol} is ${a.dir === 'above' ? 'above' : 'below'} $${fmtPrice(a.price)}`, `${a.symbol} 已${a.dir === 'above' ? '高于' : '低于'} $${fmtPrice(a.price)}`),
        body: L(`Now $${fmtPrice(price.get(a.coin)!)} · price alert`, `现价 $${fmtPrice(price.get(a.coin)!)} · 价格提醒`),
        href: `/coin/${a.coin}`,
        tone: a.dir === 'above' ? 'up' : 'down',
        at: Date.now(),
      })
    setAlerts((list) => list.filter((a) => !fired.some((f) => f.id === a.id)))
  }, [m.data, alerts, setAlerts, L])

  const feed = useQuery({
    queryKey: ['follow-feed'],
    enabled: follows.length > 0,
    refetchInterval: 15_000,
    queryFn: () => fetch('/api/feed?kind=trade&limit=30').then((r) => r.json()).then((j) => (j.posts ?? []) as CommunityPost[]),
  })
  const since = useRef<number | null>(null)
  useEffect(() => {
    const posts = feed.data
    if (!posts?.length) return
    const top = Math.max(...posts.map((p) => p.id))
    if (since.current == null) {
      // Only swaps made after this page opened count as news.
      since.current = Number(localStorage.getItem('purl.follow.since')) || top
    }
    const me = w.address?.toLowerCase()
    for (const p of posts) {
      if (p.id <= since.current || !p.coin || !follows.includes(p.coin) || p.address.toLowerCase() === me) continue
      const sym = m.data?.coins.find((c) => c.id === p.coin)?.symbol ?? '…'
      const buy = p.side === 'buy'
      pushInbox({
        id: `trade-${p.id}`,
        title: L(`${displayName(p)} ${buy ? 'bought' : 'sold'} ${fmtAmount(p.amount ?? 0, 4)} ${sym}`, `${displayName(p)} ${buy ? '买入' : '卖出'} ${fmtAmount(p.amount ?? 0, 4)} ${sym}`),
        body: L(`for ${fmtAmount(p.paid ?? 0, 6)} ${p.paySym} · a coin you follow`, `金额 ${fmtAmount(p.paid ?? 0, 6)} ${p.paySym} · 你关注的币`),
        href: `/coin/${p.coin}`,
        tone: buy ? 'up' : 'down',
        at: p.at * 1000,
      })
    }
    since.current = Math.max(since.current, top)
    localStorage.setItem('purl.follow.since', String(since.current))
  }, [feed.data, follows, w.address, m.data, L])

  return null
}

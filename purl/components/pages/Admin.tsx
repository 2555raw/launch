'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLang } from '@/lib/i18n'
import { useMe, useSignIn } from '@/lib/community'
import { fmtInt } from '@/lib/format'
import { PageHead } from '../PageHead'
import { Segmented } from '../Segmented'

type Stats = {
  daily: { day: string; views: number; visitors: number }[]
  pages: { path: string; views: number; visitors: number }[]
  refs: { ref: string; visitors: number }[]
  errors: { id: number; source: string; message: string; url: string; count: number; first_at: string; last_at: string; stack: string }[]
  totals: { views: number; visitors: number; today: number }
  alerts: boolean
}

const ago = (t: string) => {
  const s = (Date.now() - +new Date(t)) / 1000
  return s < 60 ? `${s | 0}s` : s < 3600 ? `${(s / 60) | 0}m` : s < 86400 ? `${(s / 3600) | 0}h` : `${(s / 86400) | 0}d`
}

/** Visits and errors, from PURL's own tables. Only wallets in ADMIN_ADDRESSES can open it. */
export function Admin() {
  const { L } = useLang()
  const me = useMe()
  const signIn = useSignIn()
  const [days, setDays] = useState<'7' | '30' | '90'>('30')
  const [open, setOpen] = useState<number | null>(null)
  const q = useQuery({
    queryKey: ['admin-stats', days],
    enabled: !!me.data?.admin,
    refetchInterval: 30_000,
    queryFn: () => fetch(`/api/admin/stats?days=${days}`).then((r) => (r.ok ? (r.json() as Promise<Stats>) : Promise.reject(new Error(String(r.status))))),
  })

  if (!me.data?.admin)
    return (
      <div className="wrap">
        <PageHead title={L('Admin', '管理')} sub={L('Visits and errors. Sign in with an admin wallet to see them.', '访问与错误统计。请用管理员钱包登录查看。')} />
        <div className="card flex flex-col items-center px-6 py-16 text-center">
          <p className="text-[13px] text-mute">{me.data?.address ? L('This wallet is not an admin.', '此钱包不是管理员。') : L('Not signed in.', '尚未登录。')}</p>
          {!me.data?.address && (
            <button onClick={() => signIn()} className="btn-primary mt-5">
              {L('Sign in', '登录')}
            </button>
          )}
        </div>
      </div>
    )

  const d = q.data
  const byDay = new Map(d?.daily.map((x) => [x.day, x]) ?? [])
  const series = d
    ? Array.from({ length: Number(days) }, (_, i) => {
        const day = new Date(Date.now() - (Number(days) - 1 - i) * 86_400_000).toISOString().slice(0, 10)
        return byDay.get(day) ?? { day, views: 0, visitors: 0 }
      })
    : []
  const max = Math.max(1, ...series.map((x) => x.views))
  const tile = 'card px-5 py-4'
  return (
    <div className="wrap pb-16">
      <PageHead
        title={L('Admin', '管理')}
        sub={L('Visits counted without cookies, and every error from browsers and the server.', '不使用 Cookie 统计的访问量，以及来自浏览器和服务器的所有错误。')}
        right={<Segmented label={L('Range', '范围')} value={days} onChange={setDays} options={[{ value: '7', label: '7d' }, { value: '30', label: '30d' }, { value: '90', label: '90d' }]} />}
      />
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          [L('Visitors today', '今日访客'), d?.totals.today],
          [L('Visitors', '访客'), d?.totals.visitors],
          [L('Page views', '页面浏览'), d?.totals.views],
          [L('Error kinds', '错误种类'), d?.errors.length],
        ].map(([k, v]) => (
          <div key={String(k)} className={tile}>
            <div className="text-[10.5px] uppercase tracking-[0.1em] text-mute">{k}</div>
            <div className="num mt-1 text-[24px] font-medium text-cream">{v == null ? '—' : fmtInt(Number(v))}</div>
          </div>
        ))}
      </div>

      <section className="card mt-3 p-5">
        <h2 className="text-[11px] font-medium uppercase tracking-[0.12em] text-mute">{L('Views per day', '每日浏览')}</h2>
        <div className="mt-4 flex h-36 items-end gap-[3px]">
          {series.map((x) => (
            <div key={x.day} className="group relative flex-1" style={{ height: `${Math.max(1.5, (x.views / max) * 100)}%` }} title={`${x.day}: ${x.views} views · ${x.visitors} visitors`}>
              <div className={`h-full rounded-t-[3px] transition-colors group-hover:bg-[#4ade80]/70 ${x.views ? 'bg-white/[0.16]' : 'bg-white/[0.05]'}`} />
            </div>
          ))}
          {!series.length && <p className="w-full self-center text-center text-[12px] text-dim">{q.isLoading ? L('Loading…', '加载中…') : L('No visits yet.', '暂无访问。')}</p>}
        </div>
        {series.length > 0 && (
          <div className="num mt-2 flex justify-between text-[10.5px] text-dim">
            <span>{series[0].day.slice(5)}</span>
            <span>{series[series.length - 1].day.slice(5)}</span>
          </div>
        )}
      </section>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <section className="card p-0">
          <h2 className="border-b border-line px-5 py-3 text-[11px] font-medium uppercase tracking-[0.12em] text-mute">{L('Top pages', '热门页面')}</h2>
          <ul>
            {d?.pages.map((p) => (
              <li key={p.path} className="flex justify-between gap-3 border-b border-line px-5 py-2 text-[12.5px] last:border-0">
                <span className="truncate text-cream/90">{p.path}</span>
                <span className="num shrink-0 text-mute">
                  {fmtInt(p.views)} · {fmtInt(p.visitors)} {L('people', '人')}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-0">
          <h2 className="border-b border-line px-5 py-3 text-[11px] font-medium uppercase tracking-[0.12em] text-mute">{L('Where visitors come from', '访客来源')}</h2>
          <ul>
            {d?.refs.map((r) => (
              <li key={r.ref} className="flex justify-between border-b border-line px-5 py-2 text-[12.5px] last:border-0">
                <span className="truncate text-cream/90">{r.ref}</span>
                <span className="num text-mute">{fmtInt(r.visitors)}</span>
              </li>
            ))}
            {d && !d.refs.length && <li className="px-5 py-6 text-center text-[12px] text-dim">{L('Direct visits only so far.', '目前只有直接访问。')}</li>}
          </ul>
        </section>
      </div>

      <section className="card mt-3 p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.12em] text-mute">{L('Errors', '错误')}</h2>
          <span className={`text-[11px] ${d?.alerts ? 'text-[#4ade80]' : 'text-yarn-orange'}`}>
            {d?.alerts ? L('Alerts on: new errors are posted to your webhook', '提醒已开启：新错误会发送到你的 Webhook') : L('Alerts off: set ALERT_WEBHOOK_URL to get pinged', '提醒未开启：设置 ALERT_WEBHOOK_URL 以接收通知')}
          </span>
        </div>
        <ul>
          {d?.errors.map((e) => (
            <li key={e.id} className="border-b border-line last:border-0">
              <button onClick={() => setOpen(open === e.id ? null : e.id)} className="flex w-full items-start gap-3 px-5 py-2.5 text-left hover:bg-white/[0.02]">
                <span className={`mt-0.5 shrink-0 rounded px-1.5 py-px text-[10px] font-semibold uppercase ${e.source === 'server' ? 'bg-[#ef4444]/15 text-[#f87171]' : 'bg-yarn-orange/15 text-yarn-orange'}`}>{e.source}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] text-cream">{e.message}</span>
                  <span className="block truncate text-[11px] text-mute">{e.url}</span>
                </span>
                <span className="num shrink-0 text-right text-[11px] text-mute">
                  ×{fmtInt(e.count)}
                  <span className="block text-dim">{ago(e.last_at)}</span>
                </span>
              </button>
              {open === e.id && <pre className="mx-5 mb-3 max-h-60 overflow-auto rounded-lg bg-black/40 p-3 text-[11px] leading-relaxed text-cream/70">{e.stack || L('No stack trace.', '没有堆栈信息。')}</pre>}
            </li>
          ))}
          {d && !d.errors.length && <li className="px-5 py-8 text-center text-[12px] text-dim">{L('No errors. Everything is holding.', '没有错误，一切正常。')}</li>}
        </ul>
      </section>
    </div>
  )
}

import 'server-only'
import { createHash } from 'node:crypto'
import { hasDb, q } from './db'

const SALT = process.env.SESSION_SECRET ?? 'purl'
const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16)
const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n)

/**
 * One page view. The visitor id is a hash of IP, browser and day, so a person counts once a day,
 * nobody can be followed across days, and no cookie is set.
 */
export async function recordView(path: string, ref: string, ip: string, ua: string) {
  if (!hasDb() || /bot|crawl|spider|preview|headless|lighthouse/i.test(ua)) return
  const day = new Date().toISOString().slice(0, 10)
  let host = ''
  try {
    host = ref ? new URL(ref).hostname.replace(/^www\./, '') : ''
  } catch {}
  await q(
    `insert into visits (day, path, visitor, ref) values ($1, $2, $3, $4)
     on conflict (day, path, visitor) do update set views = visits.views + 1`,
    [day, clip(path.split('?')[0], 200), hash(`${SALT}|${day}|${ip}|${ua}`), clip(host, 100)],
  )
}

/**
 * One error, grouped by where it happened and what it said. The first time a new error shows up,
 * and again at most once an hour while it keeps happening, it is posted to ALERT_WEBHOOK_URL
 * (a Discord, Slack or Telegram-bot webhook) if that is set.
 */
export async function recordError(e: { source: 'client' | 'server'; message: string; stack?: string; url?: string }) {
  const message = clip(e.message, 500)
  const stack = clip(e.stack, 4000)
  const top = stack.split('\n').find((l) => /at |@/.test(l)) ?? ''
  const sig = hash(`${e.source}|${message.replace(/0x[0-9a-f]+|\d+/gi, '#')}|${top.replace(/:\d+:\d+/g, '')}`)
  console.error(`[${e.source} error]`, message, e.url ?? '')
  if (!hasDb()) return
  const [row] = await q<{ id: number; count: number; alerted_at: Date | null }>(
    `insert into errors (sig, source, message, stack, url) values ($1, $2, $3, $4, $5)
     on conflict (sig) do update set count = errors.count + 1, last_at = now(), stack = excluded.stack, url = excluded.url
     returning id, count, alerted_at`,
    [sig, e.source, message, stack, clip(e.url, 300)],
  )
  if (row.alerted_at && Date.now() - +new Date(row.alerted_at) < 3_600_000) return
  await q(`update errors set alerted_at = now() where id = $1`, [row.id])
  alert(`PURL ${e.source} error${row.count > 1 ? ` (×${row.count})` : ''}: ${message}${e.url ? `\n${e.url}` : ''}`).catch(() => {})
}

async function alert(text: string) {
  const url = process.env.ALERT_WEBHOOK_URL
  if (!url) return
  await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    // Discord reads `content`, Slack `text`, a Telegram bot `text` with `chat_id` in the URL.
    body: JSON.stringify({ content: text.slice(0, 1900), text: text.slice(0, 3500) }),
    signal: AbortSignal.timeout(5000),
  })
}

export async function stats(days: number) {
  const since = `(now() - interval '${Math.max(1, Math.min(90, days | 0))} days')`
  const [daily, pages, refs, errs, totals] = await Promise.all([
    q<{ day: string; views: number; visitors: number }>(`select to_char(day,'YYYY-MM-DD') as day, sum(views)::int as views, count(distinct visitor)::int as visitors from visits where day >= ${since}::date group by day order by day`),
    q<{ path: string; views: number; visitors: number }>(`select path, sum(views)::int as views, count(distinct visitor)::int as visitors from visits where day >= ${since}::date group by path order by views desc limit 15`),
    q<{ ref: string; visitors: number }>(`select ref, count(distinct visitor)::int as visitors from visits where day >= ${since}::date and ref <> '' group by ref order by visitors desc limit 10`),
    q<{ id: number; source: string; message: string; url: string; count: number; first_at: string; last_at: string; stack: string }>(`select id, source, message, url, count, first_at, last_at, left(stack, 1200) as stack from errors order by last_at desc limit 30`),
    q<{ views: number; visitors: number; today: number }>(`select coalesce(sum(views),0)::int as views, count(distinct (day, visitor))::int as visitors, count(distinct visitor) filter (where day = current_date)::int as today from visits where day >= ${since}::date`),
  ])
  return { daily, pages, refs, errors: errs, totals: totals[0], alerts: !!process.env.ALERT_WEBHOOK_URL }
}

import 'server-only'
import { q } from './db'
import type { CommunityPost, CommunityProfile } from '../community'

const SELECT = `select p.id, p.address, p.kind, p.body, p.coin, p.side, p.amount, p.paid, p.pay_sym as "paySym", p.price, p.tx,
  extract(epoch from p.created_at)::float as at, f.name, f.handle, f.avatar, p.hidden,
  (select count(*) from reports r where r.post_id = p.id)::int as reports
  from posts p left join profiles f on f.address = p.address`

export async function getProfile(address: string): Promise<CommunityProfile | null> {
  const r = await q<CommunityProfile>('select address, name, handle, bio, avatar, header from profiles where address = $1', [address.toLowerCase()])
  return r[0] ?? null
}

export async function listPosts(o: { kind?: string | null; address?: string | null; coin?: string | null; before?: number; limit?: number; reported?: boolean }) {
  const w: string[] = o.reported ? ['exists (select 1 from reports r where r.post_id = p.id)'] : ['not p.hidden']
  const p: unknown[] = []
  if (o.kind === 'post' || o.kind === 'trade') p.push(o.kind), w.push(`p.kind = $${p.length}`)
  if (o.address) p.push(o.address.toLowerCase()), w.push(`p.address = $${p.length}`)
  if (o.coin) p.push(o.coin.toLowerCase()), w.push(`p.coin = $${p.length}`)
  if (o.before) p.push(o.before), w.push(`p.id < $${p.length}`)
  p.push(Math.min(200, Math.max(1, o.limit ?? 40)))
  const rows = await q<CommunityPost>(`${SELECT} ${w.length ? 'where ' + w.join(' and ') : ''} order by p.id desc limit $${p.length}`, p)
  return rows.map((r) => ({ ...r, id: Number(r.id) }))
}

export async function profileStats(address: string) {
  const r = await q<{ posts: string; trades: string }>(
    `select count(*) filter (where kind = 'post') as posts, count(*) filter (where kind = 'trade') as trades from posts where address = $1 and not hidden`,
    [address.toLowerCase()],
  )
  return { posts: Number(r[0]?.posts ?? 0), trades: Number(r[0]?.trades ?? 0) }
}

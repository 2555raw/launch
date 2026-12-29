import { NextResponse, type NextRequest } from 'next/server'
import { hasDb, q } from '@/lib/server/db'
import { sessionAddress } from '@/lib/server/session'

export const dynamic = 'force-dynamic'
const AUTO_HIDE = 3 // posts reported by this many different wallets hide themselves until an admin looks

export async function POST(req: NextRequest) {
  if (!hasDb()) return NextResponse.json({ error: 'Community storage is not configured' }, { status: 503 })
  const me = await sessionAddress()
  if (!me) return NextResponse.json({ error: 'Sign in with your wallet first.' }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  const id = Number(b.id)
  const reason = String(b.reason ?? '').slice(0, 40)
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'bad id' }, { status: 400 })
  const [post] = await q<{ address: string }>('select address from posts where id = $1', [id])
  if (!post) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (post.address === me.toLowerCase()) return NextResponse.json({ error: 'That is your own post.' }, { status: 400 })
  await q('insert into reports (post_id, reporter, reason) values ($1, $2, $3) on conflict do nothing', [id, me.toLowerCase(), reason])
  const [n] = await q<{ n: number }>('select count(*)::int as n from reports where post_id = $1', [id])
  if (n.n >= AUTO_HIDE) await q('update posts set hidden = true where id = $1', [id])
  return NextResponse.json({ ok: true })
}

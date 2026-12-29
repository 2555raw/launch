import { NextResponse, type NextRequest } from 'next/server'
import { isAddress } from 'viem'
import { hasDb, isAdmin, q } from '@/lib/server/db'
import { listPosts } from '@/lib/server/community'
import { sessionAddress } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  if (!hasDb()) return NextResponse.json({ posts: [], enabled: false })
  const s = req.nextUrl.searchParams
  const address = s.get('address')
  const reported = s.get('reported') === '1' && isAdmin(await sessionAddress())
  const posts = await listPosts({
    kind: s.get('kind'),
    address: address && isAddress(address) ? address : null,
    coin: s.get('coin'),
    before: Number(s.get('before')) || undefined,
    limit: Number(s.get('limit')) || 40,
    reported,
  })
  return NextResponse.json({ posts, enabled: true })
}

export async function POST(req: NextRequest) {
  const me = await sessionAddress()
  if (!me) return NextResponse.json({ error: 'Sign in with your wallet first.' }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  const body = String(b.body ?? '').trim().slice(0, 500)
  if (!body) return NextResponse.json({ error: 'Write something first.' }, { status: 400 })
  const recent = await q<{ n: string }>(`select count(*) as n from posts where address = $1 and kind = 'post' and created_at > now() - interval '20 seconds'`, [me])
  if (Number(recent[0]?.n) >= 3) return NextResponse.json({ error: 'Slow down a little.' }, { status: 429 })
  await q(`insert into posts (address, kind, body) values ($1, 'post', $2)`, [me, body])
  return NextResponse.json({ ok: true })
}

/** Delete your own post or swap, or, as an admin, hide (or restore) anyone's. */
export async function DELETE(req: NextRequest) {
  const me = await sessionAddress()
  if (!me) return NextResponse.json({ error: 'Sign in with your wallet first.' }, { status: 401 })
  const id = Number(req.nextUrl.searchParams.get('id'))
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'bad id' }, { status: 400 })
  const [post] = await q<{ address: string }>('select address from posts where id = $1', [id])
  if (!post) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (post.address === me.toLowerCase()) {
    await q('delete from posts where id = $1', [id])
    return NextResponse.json({ ok: true, deleted: true })
  }
  if (!isAdmin(me)) return NextResponse.json({ error: 'You can only delete your own posts.' }, { status: 403 })
  const restore = req.nextUrl.searchParams.get('restore') === '1'
  await q('update posts set hidden = $2 where id = $1', [id, !restore])
  if (restore) await q('delete from reports where post_id = $1', [id])
  return NextResponse.json({ ok: true, hidden: !restore })
}

import { NextResponse, type NextRequest } from 'next/server'
import { isAddress } from 'viem'
import { hasDb, q } from '@/lib/server/db'
import { listPosts } from '@/lib/server/community'
import { sessionAddress } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  if (!hasDb()) return NextResponse.json({ posts: [], enabled: false })
  const s = req.nextUrl.searchParams
  const address = s.get('address')
  const posts = await listPosts({
    kind: s.get('kind'),
    address: address && isAddress(address) ? address : null,
    coin: s.get('coin'),
    before: Number(s.get('before')) || undefined,
    limit: Number(s.get('limit')) || 40,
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

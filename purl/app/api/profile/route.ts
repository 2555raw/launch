import { NextResponse, type NextRequest } from 'next/server'
import { isAddress } from 'viem'
import { hasDb, q } from '@/lib/server/db'
import { getProfile, profileStats } from '@/lib/server/community'
import { sessionAddress } from '@/lib/server/session'

export const dynamic = 'force-dynamic'
const IMG = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/

export async function GET(req: NextRequest) {
  const a = req.nextUrl.searchParams.get('address') || ''
  const h = req.nextUrl.searchParams.get('handle') || ''
  if (!hasDb()) return NextResponse.json({ profile: null, stats: { posts: 0, trades: 0 }, enabled: false })
  let address = a.toLowerCase()
  if (!isAddress(a)) {
    const r = h ? await q<{ address: string }>('select address from profiles where handle = $1', [h.toLowerCase()]) : []
    if (!r[0]) return NextResponse.json({ error: 'not found' }, { status: 404 })
    address = r[0].address
  }
  return NextResponse.json({ address, profile: await getProfile(address), stats: await profileStats(address), enabled: true })
}

export async function PUT(req: NextRequest) {
  const me = await sessionAddress()
  if (!me) return NextResponse.json({ error: 'Sign in with your wallet first.' }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  const name = String(b.name ?? '').trim().slice(0, 40)
  const bio = String(b.bio ?? '').trim().slice(0, 280)
  const handle = String(b.handle ?? '').trim().replace(/^@/, '').toLowerCase()
  if (handle && !/^[a-z0-9_]{3,20}$/.test(handle)) return NextResponse.json({ error: 'Handles use 3 to 20 letters, numbers or underscores.' }, { status: 400 })
  for (const [k, max] of [['avatar', 200_000], ['header', 600_000]] as const) {
    const v = b[k]
    if (v != null && v !== '' && (typeof v !== 'string' || v.length > max || !IMG.test(v))) return NextResponse.json({ error: `That ${k} image is too large or not an image.` }, { status: 400 })
  }
  try {
    await q(
      `insert into profiles (address, name, handle, bio, avatar, header, updated_at) values ($1,$2,$3,$4,$5,$6,now())
       on conflict (address) do update set name=$2, handle=$3, bio=$4, avatar=$5, header=$6, updated_at=now()`,
      [me, name, handle || null, bio, b.avatar || null, b.header || null],
    )
  } catch (e: any) {
    if (e?.code === '23505') return NextResponse.json({ error: 'That handle is taken.' }, { status: 409 })
    throw e
  }
  return NextResponse.json({ profile: await getProfile(me) })
}

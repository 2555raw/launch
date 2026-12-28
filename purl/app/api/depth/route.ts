import { NextResponse, type NextRequest } from 'next/server'
import { isAddress, type Address } from 'viem'
import { ETH_USDG_POOL } from '@/lib/chain'
import { getDepth } from '@/lib/server/depth'

export const dynamic = 'force-dynamic'
const RANGES = [2, 6, 20]

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const pool = (q.get('pool') || ETH_USDG_POOL) as Address
  const range = Number(q.get('range') || 6)
  const n = Math.min(120, Math.max(10, Number(q.get('n') || 40)))
  if (!isAddress(pool) || !RANGES.includes(range)) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  try {
    return NextResponse.json(await getDepth(pool, range, n), { headers: { 'cache-control': 'public, max-age=30' } })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || 'depth unavailable' }, { status: 502 })
  }
}

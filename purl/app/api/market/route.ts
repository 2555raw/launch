import { NextResponse } from 'next/server'
import { getLiveMarket as getMarket } from '@/lib/server/market'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const data = await getMarket()
    return NextResponse.json(data, { headers: { 'cache-control': 'public, max-age=30, stale-while-revalidate=60' } })
  } catch (e) {
    return NextResponse.json({ error: 'market data unavailable' }, { status: 503 })
  }
}

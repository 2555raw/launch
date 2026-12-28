import { NextResponse } from 'next/server'
import { getChain } from '@/lib/server/chain'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return NextResponse.json(await getChain(), { headers: { 'cache-control': 'public, max-age=5' } })
  } catch {
    return NextResponse.json({ error: 'chain unavailable' }, { status: 503 })
  }
}

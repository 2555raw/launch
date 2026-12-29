import { NextResponse, type NextRequest } from 'next/server'
import { hasDb, isAdmin } from '@/lib/server/db'
import { sessionAddress } from '@/lib/server/session'
import { stats } from '@/lib/server/telemetry'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  if (!isAdmin(await sessionAddress())) return NextResponse.json({ error: 'Admins only' }, { status: 403 })
  if (!hasDb()) return NextResponse.json({ error: 'No database' }, { status: 503 })
  return NextResponse.json(await stats(Number(req.nextUrl.searchParams.get('days')) || 30))
}

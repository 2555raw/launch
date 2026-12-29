import { NextResponse, type NextRequest } from 'next/server'
import { recordError, recordView } from '@/lib/server/telemetry'

export const dynamic = 'force-dynamic'

const recent = new Map<string, number[]>()
/** At most 30 events a minute from one address, so a broken loop can't flood the tables. */
function allowed(ip: string) {
  const now = Date.now()
  const list = (recent.get(ip) ?? []).filter((t) => now - t < 60_000)
  list.push(now)
  recent.set(ip, list)
  if (recent.size > 5000) recent.clear()
  return list.length <= 30
}

export async function POST(req: NextRequest) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local'
  if (!allowed(ip)) return new NextResponse(null, { status: 204 })
  const b = await req.json().catch(() => null)
  try {
    if (b?.t === 'view' && typeof b.path === 'string' && b.path.startsWith('/')) await recordView(b.path, String(b.ref ?? ''), ip, req.headers.get('user-agent') ?? '')
    else if (b?.t === 'error' && typeof b.message === 'string') await recordError({ source: 'client', message: b.message, stack: b.stack, url: b.url })
  } catch {}
  return new NextResponse(null, { status: 204 })
}

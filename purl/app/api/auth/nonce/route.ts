import { NextResponse, type NextRequest } from 'next/server'
import { isAddress } from 'viem'
import { signInMessage } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const a = req.nextUrl.searchParams.get('address') || ''
  if (!isAddress(a)) return NextResponse.json({ error: 'bad address' }, { status: 400 })
  return NextResponse.json({ message: signInMessage(a, req.nextUrl.host, Date.now()) })
}

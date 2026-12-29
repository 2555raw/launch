import { NextResponse } from 'next/server'
import { hasDb, isAdmin } from '@/lib/server/db'
import { getProfile } from '@/lib/server/community'
import { sessionAddress } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!hasDb()) return NextResponse.json({ address: null, profile: null, enabled: false })
  const address = await sessionAddress()
  return NextResponse.json({ address, profile: address ? await getProfile(address) : null, admin: isAdmin(address), enabled: true })
}

import { NextResponse, type NextRequest } from 'next/server'
import { isAddress, verifyMessage } from 'viem'
import { publicClient } from '@/lib/chain'
import { setSession, signInMessage } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const { address, message, signature } = await req.json().catch(() => ({}))
  if (!isAddress(address) || typeof message !== 'string' || typeof signature !== 'string') return NextResponse.json({ error: 'bad request' }, { status: 400 })
  const issued = Date.parse(/Issued: (.+)$/m.exec(message)?.[1] ?? '')
  if (!issued || Math.abs(Date.now() - issued) > 10 * 60_000 || message !== signInMessage(address, req.nextUrl.host, issued))
    return NextResponse.json({ error: 'The sign-in message expired. Try again.' }, { status: 400 })
  // EOA signatures verify locally; smart-account wallets are checked on chain (ERC-1271).
  const ok = (await verifyMessage({ address, message, signature: signature as `0x${string}` }).catch(() => false)) || (await publicClient.verifyMessage({ address, message, signature: signature as `0x${string}` }).catch(() => false))
  if (!ok) return NextResponse.json({ error: 'The signature does not match this wallet.' }, { status: 401 })
  await setSession(address)
  return NextResponse.json({ address: address.toLowerCase() })
}

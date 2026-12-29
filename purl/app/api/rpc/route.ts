import { NextResponse, type NextRequest } from 'next/server'
import { RPC_URL } from '@/lib/chain'

// Read-only JSON-RPC relay to Robinhood Chain. The public RPC sometimes answers browsers with a
// duplicated Access-Control-Allow-Origin header, which the browser rejects; this relays reads only.
// Signing and sending always go through the user's own wallet, never through here.
export const dynamic = 'force-dynamic'

const ALLOWED = new Set([
  'eth_chainId',
  'eth_blockNumber',
  'eth_call',
  'eth_getBalance',
  'eth_getTransactionCount',
  'eth_getTransactionReceipt',
  'eth_getTransactionByHash',
  'eth_getBlockByNumber',
  'eth_getCode',
  'eth_feeHistory',
  'eth_gasPrice',
  'eth_maxPriorityFeePerGas',
  'eth_estimateGas',
  'eth_simulateV1',
  'net_version',
])
const MAX_BATCH = 50

export async function POST(req: NextRequest) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'bad json' }, { status: 400 })
  }
  const calls = Array.isArray(body) ? body : [body]
  if (!calls.length || calls.length > MAX_BATCH) return NextResponse.json({ error: 'batch too large' }, { status: 400 })
  for (const c of calls) {
    if (!c || typeof c !== 'object' || !ALLOWED.has(String((c as any).method))) {
      return NextResponse.json({ jsonrpc: '2.0', id: (c as any)?.id ?? null, error: { code: -32601, message: 'method not allowed' } }, { status: 403 })
    }
  }
  try {
    const r = await fetch(RPC_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000), cache: 'no-store' })
    const text = await r.text()
    return new NextResponse(text, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'upstream unavailable' }, { status: 502 })
  }
}

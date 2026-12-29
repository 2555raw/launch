import { NextResponse, type NextRequest } from 'next/server'
import { decodeEventLog, formatUnits, isHash, parseAbi, type Address } from 'viem'
import { ETH_USDG_POOL, USDG, WETH, erc20Abi, poolAbi, publicClient, sameAddr } from '@/lib/chain'
import { ROUTERS } from '@/lib/swap'
import { hasDb, q } from '@/lib/server/db'
import { listPosts } from '@/lib/server/community'

export const dynamic = 'force-dynamic'
const ev = parseAbi(['event Transfer(address indexed from, address indexed to, uint256 value)', 'event Withdrawal(address indexed src, uint256 wad)'])
const decCache = new Map<string, number>()
async function decimals(a: Address) {
  const k = a.toLowerCase()
  if (!decCache.has(k)) decCache.set(k, Number(await publicClient.readContract({ address: a, abi: erc20Abi, functionName: 'decimals' })))
  return decCache.get(k)!
}
const isMajor = (a: string) => sameAddr(a, WETH.address) || sameAddr(a, USDG.address)

export async function GET(req: NextRequest) {
  if (!hasDb()) return NextResponse.json({ trades: [] })
  const coin = req.nextUrl.searchParams.get('coin')
  if (!coin) return NextResponse.json({ error: 'coin required' }, { status: 400 })
  return NextResponse.json({ trades: await listPosts({ kind: 'trade', coin, limit: 200 }) })
}

/** Records a swap made through PURL. Everything stored is read back from the chain, never taken from the request. */
export async function POST(req: NextRequest) {
  if (!hasDb()) return NextResponse.json({ error: 'Community storage is not configured' }, { status: 503 })
  const { hash } = await req.json().catch(() => ({}))
  if (!isHash(hash)) return NextResponse.json({ error: 'bad hash' }, { status: 400 })
  const [tx, rc] = await Promise.all([publicClient.getTransaction({ hash }), publicClient.waitForTransactionReceipt({ hash, timeout: 30_000 })])
  if (rc.status !== 'success' || !tx.to || !ROUTERS.some((r) => sameAddr(tx.to!, r))) return NextResponse.json({ error: 'not a PURL swap' }, { status: 400 })
  const user = tx.from
  let tin: { token: string; amt: bigint } | null = tx.value > 0n ? { token: WETH.address, amt: tx.value } : null
  let tout: { token: string; amt: bigint } | null = null
  for (const l of rc.logs) {
    try {
      const d = decodeEventLog({ abi: ev, data: l.data, topics: l.topics })
      if (d.eventName === 'Transfer') {
        if (sameAddr(d.args.from, user) && !tin) tin = { token: l.address, amt: d.args.value }
        if (sameAddr(d.args.to, user)) tout = { token: l.address, amt: d.args.value }
      } else if (d.eventName === 'Withdrawal' && sameAddr(l.address, WETH.address) && sameAddr(d.args.src, tx.to) && !tout) tout = { token: WETH.address, amt: d.args.wad }
    } catch {}
  }
  if (!tin || !tout) return NextResponse.json({ error: 'could not read the swap' }, { status: 400 })
  const buy = !isMajor(tout.token) || (isMajor(tin.token) && sameAddr(tout.token, WETH.address))
  const coinTok = buy ? tout : tin
  const payTok = buy ? tin : tout
  const coin = sameAddr(coinTok.token, WETH.address) ? 'eth' : coinTok.token.toLowerCase()
  const amount = Number(formatUnits(coinTok.amt, await decimals(coinTok.token as Address)))
  const paid = Number(formatUnits(payTok.amt, await decimals(payTok.token as Address)))
  const paySym = sameAddr(payTok.token, WETH.address) ? 'ETH' : sameAddr(payTok.token, USDG.address) ? 'USDG' : '?'
  // USD price of the coin in this swap: straight from USDG, or through ETH's price in the ETH/USDG pool right now.
  let price: number | null = null
  if (amount > 0 && paySym === 'USDG') price = paid / amount
  else if (amount > 0 && paySym === 'ETH') {
    const s0 = (await publicClient.readContract({ address: ETH_USDG_POOL, abi: poolAbi, functionName: 'slot0' }).catch(() => null)) as readonly [bigint, ...unknown[]] | null
    if (s0) {
      const r = Number(s0[0]) / 2 ** 96
      const eth = r * r * 1e12
      price = (paid * eth) / amount
    }
  }
  const block = await publicClient.getBlock({ blockNumber: rc.blockNumber })
  await q(
    `insert into posts (address, kind, coin, side, amount, paid, pay_sym, price, tx, created_at) values ($1,'trade',$2,$3,$4,$5,$6,$7,$8,to_timestamp($9)) on conflict (tx) do nothing`,
    [user.toLowerCase(), coin, buy ? 'buy' : 'sell', amount, paid, paySym, price, hash.toLowerCase(), Number(block.timestamp)],
  )
  return NextResponse.json({ ok: true, coin, side: buy ? 'buy' : 'sell', amount, paid, paySym })
}

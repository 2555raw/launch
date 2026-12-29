import { NextResponse, type NextRequest } from 'next/server'
import { isAddress } from 'viem'
import { hasDb, q } from '@/lib/server/db'

export const dynamic = 'force-dynamic'

/**
 * Cost basis per coin from the swaps this wallet made through PURL (average cost): how much it holds
 * from them, what that cost on average, and the profit already taken by selling.
 */
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get('address') ?? ''
  if (!hasDb() || !isAddress(address)) return NextResponse.json({ coins: {} })
  const rows = await q<{ coin: string; side: string; amount: number; price: number | null }>(
    `select coin, side, amount, price from posts where kind = 'trade' and address = $1 order by created_at, id`,
    [address.toLowerCase()],
  )
  const coins: Record<string, { qty: number; cost: number; realized: number; trades: number; priced: boolean }> = {}
  for (const r of rows) {
    const c = (coins[r.coin] ??= { qty: 0, cost: 0, realized: 0, trades: 0, priced: true })
    c.trades++
    if (r.price == null) {
      c.priced = false
      continue
    }
    if (r.side === 'buy') {
      c.qty += r.amount
      c.cost += r.amount * r.price
    } else {
      const sold = Math.min(r.amount, c.qty)
      const avg = c.qty > 0 ? c.cost / c.qty : r.price
      c.realized += sold * (r.price - avg)
      c.cost -= sold * avg
      c.qty -= sold
    }
  }
  const out = Object.fromEntries(Object.entries(coins).map(([k, c]) => [k, { qty: c.qty, avgCost: c.qty > 0 ? c.cost / c.qty : null, realized: c.realized, trades: c.trades, complete: c.priced }]))
  return NextResponse.json({ coins: out })
}

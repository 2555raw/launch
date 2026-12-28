// Limit orders on Robinhood Chain, through Assetria's own contract (contracts/AssetriaOrders.sol). Place an
// order to buy a stock with USDG at or below a price, or to sell one at or above a price. Tokens stay in
// the wallet until a fill; any open order can be cancelled.
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Avatar, Box, Button, InputBase, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { erc20Abi, type Address } from 'viem'
import { useQuery } from '@tanstack/react-query'
import { t, z } from '../theme/tokens'
import { Bt, Lt, In } from '../theme/styles'
import { ROBINHOOD, useAssets, useChains } from '../lib/api'
import { describeError, explorerTx, type ChainX } from '../lib/lifi'
import { PHASE_LABEL, USDG, client, fmtPrice, referencePrice, fmtQty, fromRaw, poolFor, stockTokens, toRaw, usePools, type Phase, type Pool } from '../lib/pools'
import { ORDERS_ADDRESS, cancelOrder, ordersLive, pendingNeed, placeOrder, useLimitOrders, type LimitOrder } from '../lib/limitOrders'
import { resolveImg } from '../lib/img'
import { useWallet } from '../components/wallet/WalletProvider'
import { ExternalIcon } from '../components/icons'
import { Cell, Page, PageHero, Panel, Row, TableHead } from './common'

const EXPIRY = [
  { label: '1 day', s: 86_400 },
  { label: '7 days', s: 7 * 86_400 },
  { label: '30 days', s: 30 * 86_400 },
  { label: 'No expiry', s: 0 },
]
const TIP_BPS = 20n // 0.2% of the order, in what it pays with, for whoever fills it
const busy = (p: Phase) => p === 'switching' || p === 'approving' || p === 'confirming' || p === 'pending'

const field = { ...In, display: 'flex', alignItems: 'center', gap: 1, px: 2, height: 52, borderRadius: t.radius.input, mt: 1 }
const label = { fontSize: 13, color: t.color.textMuted }
const seg = (on: boolean) => ({ ...(on ? Bt : Lt), backdropFilter: 'none', height: 36, px: 2, flex: 1 })

export default function OrdersPage() {
  const wallet = useWallet()
  const { account, walletClient, switchChain, openWalletMenu } = wallet
  const { data: chains } = useChains()
  const chain = chains?.find((c) => c.id === ROBINHOOD) as ChainX | undefined
  const assets = useAssets()
  const pools = usePools(assets.data?.assets)
  const orders = useLimitOrders(account?.address)
  const qc = useQueryClient()

  // One pool per stock: its deepest pool against USDG.
  const markets = useMemo(() => {
    if (!assets.data || !pools.data) return []
    const usdg = pools.data.filter((p) => p.quote.address.toLowerCase() === USDG.address.toLowerCase())
    return stockTokens(assets.data.assets)
      .map((s) => ({ stock: s, pool: poolFor(s, usdg) }))
      .filter((m): m is { stock: typeof m.stock; pool: Pool } => !!m.pool && m.pool.liquidityUsd >= 25_000)
      .sort((a, b) => b.pool.liquidityUsd - a.pool.liquidityUsd)
  }, [assets.data, pools.data])

  const [params] = useSearchParams()
  const [ticker, setTicker] = useState(params.get('t') ?? '')
  const m = markets.find((x) => x.stock.ticker === ticker) ?? markets[0]
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [amount, setAmount] = useState('')
  const [limit, setLimit] = useState('')
  const [expiry, setExpiry] = useState(1)
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<string | null>(null)
  const [tx, setTx] = useState<string | null>(null)

  const payToken = (side === 'buy' ? USDG.address : m?.stock.address) as Address | undefined
  const balance = useQuery({
    queryKey: ['order-balance', account?.address, payToken],
    queryFn: () => client().readContract({ address: payToken!, abi: erc20Abi, functionName: 'balanceOf', args: [account!.address] }),
    enabled: !!account && !!payToken,
    refetchInterval: 30_000,
  })
  useEffect(() => { setAmount('') }, [side, ticker])
  const price = m?.pool.priceUsd ?? 0
  const asset = m ? assets.data?.assets.find((a) => a.ticker === m.stock.ticker) : undefined
  const ref = asset ? referencePrice(asset, ROBINHOOD) : undefined
  const gap = ref && price ? (price - ref) / ref : 0
  const lim = Number(limit) || price
  const qty = Number(amount) || 0
  const payDec = side === 'buy' ? USDG.decimals : m?.stock.decimals ?? 18
  const getDec = side === 'buy' ? m?.stock.decimals ?? 18 : USDG.decimals
  const amountIn = toRaw(qty, payDec)
  const tip = (amountIn * TIP_BPS) / 10_000n
  const bal = balance.data
  const short = bal !== undefined && amountIn + tip > bal
  const maxHuman = bal !== undefined ? fromRaw((bal * 10_000n) / (10_000n + TIP_BPS), payDec) : 0
  const receive = side === 'buy' ? (lim > 0 ? qty / lim : 0) : qty * lim
  const minOut = toRaw(receive, getDec)
  const ticks = side === 'buy' ? 'USDG' : m?.stock.ticker ?? ''
  const away = price > 0 && lim > 0 ? ((lim - price) / price) * 100 : 0
  const fillsNow = side === 'buy' ? lim >= price : lim <= price

  const ctx = () => ({ walletClient: walletClient!, account: account!, chain, switchChain, onPhase: setPhase })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['limit-orders'] }); qc.invalidateQueries({ queryKey: ['order-balance'] }) }

  const submit = async () => {
    if (!account || !walletClient) return openWalletMenu()
    if (!m || !(amountIn > 0n) || !(minOut > 0n)) return
    setError(null)
    setTx(null)
    try {
      const tokenIn = (side === 'buy' ? USDG.address : m.stock.address) as Address
      const tokenOut = (side === 'buy' ? m.stock.address : USDG.address) as Address
      const exp = EXPIRY[expiry].s ? Math.floor(Date.now() / 1000) + EXPIRY[expiry].s : 0
      const hash = await placeOrder(ctx(), { tokenIn, tokenOut, fee: m.pool.fee, amountIn, minOut, tip, expiresAt: exp }, pendingNeed(orders.data ?? [], tokenIn))
      setTx(hash)
      setAmount('')
      refresh()
    } catch (e) {
      setPhase('failed')
      setError(describeError(e))
    }
  }

  const cancel = async (o: LimitOrder) => {
    if (!account || !walletClient) return openWalletMenu()
    setError(null)
    try {
      await cancelOrder(ctx(), o.id)
      refresh()
    } catch (e) {
      setPhase('failed')
      setError(describeError(e))
    }
  }

  const tokenInfo = (a: Address) => {
    if (a.toLowerCase() === USDG.address.toLowerCase()) return { symbol: 'USDG', decimals: USDG.decimals, logo: undefined as string | undefined }
    const s = markets.find((x) => x.stock.address.toLowerCase() === a.toLowerCase())?.stock
    return { symbol: s?.ticker ?? `${a.slice(0, 6)}…`, decimals: s?.decimals ?? 18, logo: s?.logo }
  }

  return (
    <Page maxWidth={1080}>
      <PageHero
        label="Trade"
        title="Limit orders"
        lead="Buy a stock at your price or lower, or sell it at your price or higher. Your tokens stay in your wallet until the order fills, and you can cancel any time."
      />

      {!ordersLive() ? (
        <Panel sx={{ p: { xs: 3, md: 4 } }}>
          <Typography sx={{ ...t.type.cardTitle, color: t.color.text }}>Coming soon</Typography>
          <Typography sx={{ ...t.type.body, color: t.color.textMuted, mt: 1.5, maxWidth: 620 }}>
            Limit orders run on Assetria’s own contract. It is written and tested, and goes live here once it is deployed on Robinhood Chain. It has not had a third-party audit yet.
          </Typography>
        </Panel>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '400px minmax(0,1fr)' }, gap: 2.5, alignItems: 'start' }}>
          <Panel sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button onClick={() => setSide('buy')} aria-pressed={side === 'buy'} sx={seg(side === 'buy')}>Buy</Button>
              <Button onClick={() => setSide('sell')} aria-pressed={side === 'sell'} sx={seg(side === 'sell')}>Sell</Button>
            </Box>

            <Typography sx={{ ...label, mt: 3 }}>Stock</Typography>
            <Box component="select" value={m?.stock.ticker ?? ''} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { setTicker(e.target.value); setLimit('') }} aria-label="Stock" sx={{ ...field, width: '100%', boxSizing: 'border-box', color: t.color.text, font: 'inherit', fontSize: 15, border: 'none', outline: 'none', appearance: 'none', cursor: 'pointer' }}>
              {markets.map((x) => <option key={x.stock.ticker} value={x.stock.ticker} style={{ background: '#0b0b0e' }}>{x.stock.ticker} · {x.stock.name}</option>)}
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2.5 }}>
              <Typography sx={label}>{side === 'buy' ? 'Spend' : 'Sell'}</Typography>
              {bal !== undefined && (
                <Box component="button" type="button" onClick={() => setAmount(String(Math.floor(maxHuman * 1e6) / 1e6))} sx={{ all: 'unset', cursor: 'pointer', ...label, '&:hover': { color: t.color.text } }}>
                  Balance {fmtQty(fromRaw(bal, payDec), side === "buy" ? 2 : 4)} · Max
                </Box>
              )}
            </Box>
            <Box sx={field}>
              <InputBase value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0.00" inputProps={{ inputMode: 'decimal', 'aria-label': 'Amount' }} sx={{ flex: 1, color: t.color.text, fontSize: 18 }} />
              <Typography sx={{ color: t.color.textMuted, fontSize: 14 }}>{ticks}</Typography>
            </Box>

            <Typography sx={{ ...label, mt: 2.5 }}>{side === 'buy' ? 'Buy at or below' : 'Sell at or above'}</Typography>
            <Box sx={field}>
              <Typography sx={{ color: t.color.textMuted }}>$</Typography>
              <InputBase value={limit} onChange={(e) => setLimit(e.target.value.replace(/[^0-9.]/g, ''))} placeholder={price ? fmtPrice(price) : '0.00'} inputProps={{ inputMode: 'decimal', 'aria-label': 'Limit price' }} sx={{ flex: 1, color: t.color.text, fontSize: 18 }} />
              <Typography sx={{ color: t.color.textMuted, fontSize: 13 }}>{price ? `now $${fmtPrice(price)}` : ''}</Typography>
            </Box>
            {Math.abs(gap) >= 0.05 && ref && <Typography sx={{ fontSize: 12, color: '#F5B14C', mt: 0.75 }}>This pool is {Math.abs(gap * 100).toFixed(0)}% {gap < 0 ? 'below' : 'above'} the ${fmtPrice(ref)} other issuers trade at. Orders fill at the pool’s price.</Typography>}
            {price > 0 && limit && <Typography sx={{ fontSize: 12, color: fillsNow ? '#F5B14C' : t.color.textLabel, mt: 0.75 }}>{fillsNow ? 'At or past today’s price: it can fill at the next check if the pool still pays your limit after its fee.' : `${Math.abs(away).toFixed(1)}% ${away < 0 ? 'below' : 'above'} today’s price.`}</Typography>}

            <Typography sx={{ ...label, mt: 2.5 }}>Expires</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0.75, mt: 1 }}>
              {EXPIRY.map((e, i) => <Button key={e.label} onClick={() => setExpiry(i)} aria-pressed={expiry === i} sx={{ ...seg(expiry === i), height: 34, px: 0, fontSize: 12 }}>{e.label}</Button>)}
            </Box>

            <Box sx={{ mt: 3, display: 'grid', gap: 0.75 }}>
              <Line k="You receive at least" v={qty > 0 ? `${fmtQty(receive)} ${side === 'buy' ? m?.stock.ticker ?? '' : 'USDG'}` : '-'} />
              <Line k="Filler’s tip (0.2%)" v={qty > 0 ? `${fmtQty(fromRaw(tip, payDec), 2)} ${ticks}` : '-'} />
              <Line k="Approval" v={`Exactly what your open orders need`} />
            </Box>

            <Button fullWidth onClick={submit} disabled={!!account && (!(amountIn > 0n) || !(minOut > 0n) || short || busy(phase))} sx={{ ...Bt, height: 48, mt: 3 }}>
              {!account ? 'Connect wallet' : busy(phase) ? PHASE_LABEL[phase] : short ? `Not enough ${ticks}` : `Place ${side} order`}
            </Button>
            {error && <Typography sx={{ fontSize: 13, color: t.color.red, mt: 1.5 }}>{error}</Typography>}
            {tx && (
              <Box component="a" href={explorerTx(chain, ROBINHOOD, tx)} target="_blank" rel="noopener noreferrer" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 1.5, fontSize: 13, color: t.color.text, textDecoration: 'none' }}>
                Order placed <ExternalIcon size={13} />
              </Box>
            )}
          </Panel>

          <Panel sx={{ overflow: 'hidden' }}>
            <Typography sx={{ ...t.type.cardTitle, color: t.color.text, p: 3, pb: 2 }}>Your orders</Typography>
            <TableHead cols={[{ label: 'Order', grow: true }, { label: 'Limit', align: 'right' }, { label: 'Status', align: 'right', hide: 'xs' }, { label: '', align: 'right', w: 90 }]} />
            {!account && <Typography sx={{ ...label, p: 3 }}>Connect a wallet to see your orders.</Typography>}
            {account && orders.isLoading && <Typography sx={{ ...label, p: 3 }}>Reading your orders…</Typography>}
            {account && orders.isError && <Typography sx={{ ...label, p: 3 }}>Could not read your orders from Robinhood Chain right now. They are safe in the contract; try again in a moment.</Typography>}
            {account && orders.data?.length === 0 && <Typography sx={{ ...label, p: 3 }}>No orders yet. Place one on the left and it shows up here.</Typography>}
            {(orders.data ?? []).map((o) => {
              const a = tokenInfo(o.tokenIn), b = tokenInfo(o.tokenOut)
              const buy = a.symbol === 'USDG'
              const inH = fromRaw(o.amountIn, a.decimals), outH = fromRaw(o.minOut, b.decimals)
              const px = buy ? inH / outH : outH / inH
              const stock = buy ? b : a
              const gotH = fromRaw(o.received, b.decimals)
              const paid = buy ? (gotH ? inH / gotH : 0) : (inH ? gotH / inH : 0)
              const until = o.expiresAt ? new Date(o.expiresAt * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''
              const detail = o.status === 'filled' ? `Got ${fmtQty(gotH)} ${b.symbol} at $${fmtPrice(paid)}` : o.status === 'open' ? (until ? `Open until ${until}` : 'Open, no expiry') : o.status === 'expired' ? `Expired ${until}` : 'Cancelled'
              return (
                <Row key={String(o.id)} hoverable={false}>
                  <Cell grow>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                      <Avatar src={resolveImg(stock.logo)} sx={{ width: 26, height: 26, background: z.surface2, fontSize: 11 }}>{stock.symbol[0]}</Avatar>
                      <Box>
                        <Typography sx={{ fontSize: 14, fontWeight: 500 }}>{buy ? 'Buy' : 'Sell'} {stock.symbol}</Typography>
                        <Typography sx={{ fontSize: 12, color: t.color.textMuted }}>{fmtQty(inH)} {a.symbol} · #{String(o.id)}</Typography>
                        <Typography sx={{ fontSize: 12, color: o.status === 'filled' ? '#4ADE80' : t.color.textLabel }}>{detail}</Typography>
                      </Box>
                    </Box>
                  </Cell>
                  <Cell align="right">${fmtPrice(px)}</Cell>
                  <Cell align="right" hide="xs" sx={{ textTransform: 'capitalize', color: o.status === 'filled' ? '#4ADE80' : t.color.textMuted }}>{o.status}</Cell>
                  <Cell align="right" w={90}>{o.status === 'open' && <Button onClick={() => cancel(o)} disabled={busy(phase)} sx={{ ...Lt, backdropFilter: 'none', height: 30, px: 1.25, fontSize: 12 }}>Cancel</Button>}</Cell>
                </Row>
              )
            })}
          </Panel>
        </Box>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2.5, mt: 2.5, mb: 10 }}>
        {[
          ['Your tokens stay put', 'Nothing is deposited. At fill time the contract takes the amount from your allowance, swaps it in the Uniswap v3 pool and sends the result straight to your wallet.'],
          ['The limit is enforced onchain', 'The contract checks what you received against your limit in the same transaction. If the pool pays less, the fill reverts and nothing moves.'],
          ['Not audited yet', 'The contract has no admin and no upgrade, and its source is public, but it has not had a third-party audit. Start small.'],
        ].map(([h, p], i) => (
          <Panel key={h} sx={{ p: 3 }}>
            <Typography sx={{ fontSize: 16, fontWeight: 500, color: t.color.text }}>{h}</Typography>
            <Typography sx={{ ...t.type.small, color: t.color.textMuted, mt: 1 }}>{p}</Typography>
            {i === 2 && ORDERS_ADDRESS && (
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 1.5 }}>
                <Box component="a" href={`https://robin.etherscan.io/address/${ORDERS_ADDRESS}`} target="_blank" rel="noopener noreferrer" sx={{ ...t.type.small, color: t.color.text, display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>Contract <ExternalIcon size={12} /></Box>
                <Box component="a" href="https://github.com/2555raw/launch/blob/claude/modest-lamport-0e2nfg/prisma-markets/contracts/AssetriaOrders.sol" target="_blank" rel="noopener noreferrer" sx={{ ...t.type.small, color: t.color.text, display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>Source code <ExternalIcon size={12} /></Box>
              </Box>
            )}
          </Panel>
        ))}
      </Box>
    </Page>
  )
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: 13 }}>
      <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>{k}</Typography>
      <Typography sx={{ fontSize: 13, color: t.color.text, textAlign: 'right' }}>{v}</Typography>
    </Box>
  )
}

'use client'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { isAddress, zeroAddress, type Address } from 'viem'
import { FACTORY, FEE_TIERS, POSITION_MANAGER, USDG, WETH, erc20Abi, explorerToken, explorerTx, factoryAbi, poolAbi, positionManagerAbi, publicClient, sameAddr } from '@/lib/chain'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { txError, useWallet } from '@/lib/wallet'
import { fmtAmount, fmtPrice, fmtUsd } from '@/lib/format'
import { PageHead } from '../PageHead'
import { Segmented } from '../Segmented'

const QUOTES = { USDG, WETH } as const

export function Launch() {
  const { L } = useLang()
  const w = useWallet()
  const m = useMarket()
  const [addr, setAddr] = useState('')
  const [quoteKey, setQuoteKey] = useState<'USDG' | 'WETH'>('USDG')
  const [fee, setFee] = useState<number>(3000)
  const [price, setPrice] = useState('')
  const [status, setStatus] = useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string; hash?: string; pool?: string }>({ kind: 'idle' })
  const quote = QUOTES[quoteKey]
  const valid = isAddress(addr.trim())
  const token = addr.trim() as Address

  const meta = useQuery({
    queryKey: ['tokenmeta', token],
    enabled: valid,
    retry: 0,
    queryFn: async () => {
      const [symbol, name, decimals] = await publicClient.multicall({
        allowFailure: false,
        contracts: [
          { address: token, abi: erc20Abi, functionName: 'symbol' },
          { address: token, abi: erc20Abi, functionName: 'name' },
          { address: token, abi: erc20Abi, functionName: 'decimals' },
        ],
      })
      return { symbol: String(symbol), name: String(name), decimals: Number(decimals) }
    },
  })

  const existing = useQuery({
    queryKey: ['getpool', token, quote.address, fee],
    enabled: valid && !!meta.data && !sameAddr(token, quote.address),
    queryFn: async () => {
      const p = (await publicClient.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'getPool', args: [token, quote.address, fee] })) as Address
      if (p === zeroAddress) return { pool: null as Address | null, initialized: false, price: 0 }
      const s0 = await publicClient.readContract({ address: p, abi: poolAbi, functionName: 'slot0' })
      const sp = Number(s0[0]) / 2 ** 96
      const tokenIs0 = token.toLowerCase() < quote.address.toLowerCase()
      const d0 = tokenIs0 ? meta.data!.decimals : quote.decimals
      const d1 = tokenIs0 ? quote.decimals : meta.data!.decimals
      const p01 = sp * sp * 10 ** (d0 - d1)
      return { pool: p, initialized: s0[0] > 0n, price: tokenIs0 ? p01 : 1 / p01 }
    },
  })

  const quoteUsd = quoteKey === 'USDG' ? 1 : m.data?.ethUsd ?? 0
  const priceNum = Number(price)
  const sqrtPriceX96 = useMemo(() => {
    if (!meta.data || !(priceNum > 0)) return 0n
    const tokenIs0 = token.toLowerCase() < quote.address.toLowerCase()
    const d0 = tokenIs0 ? meta.data.decimals : quote.decimals
    const d1 = tokenIs0 ? quote.decimals : meta.data.decimals
    const human01 = tokenIs0 ? priceNum : 1 / priceNum
    const raw = human01 * 10 ** (d1 - d0)
    const sq = Math.sqrt(raw)
    if (!Number.isFinite(sq) || sq <= 0) return 0n
    // sqrt(price) in Q64.96, built in two halves to keep float precision
    const hi = BigInt(Math.floor(sq * 2 ** 48))
    const v = hi * 2n ** 48n
    const MIN = 4295128739n
    const MAX = 1461446703485210103287273052203988822378723970342n
    return v > MIN && v < MAX ? v : 0n
  }, [meta.data, priceNum, token, quote])

  async function create() {
    if (!meta.data || !sqrtPriceX96) return
    try {
      let account = w.address
      if (!account) account = await w.connect()
      if (!account) return
      setStatus({ kind: 'busy', msg: L('Switching to Robinhood Chain…', '正在切换到 Robinhood Chain…') })
      await w.ensureChain()
      const wc = w.client()
      const [t0, t1] = token.toLowerCase() < quote.address.toLowerCase() ? [token, quote.address] : [quote.address, token]
      setStatus({ kind: 'busy', msg: L('Confirm the pool in your wallet…', '请在钱包中确认创建池子…') })
      const hash = await wc.writeContract({ account, chain: wc.chain, address: POSITION_MANAGER, abi: positionManagerAbi, functionName: 'createAndInitializePoolIfNecessary', args: [t0, t1, fee, sqrtPriceX96] })
      setStatus({ kind: 'busy', msg: L('Waiting for the block…', '等待出块…') })
      const r = await publicClient.waitForTransactionReceipt({ hash })
      if (r.status !== 'success') throw new Error(L('The transaction reverted.', '交易被回滚。'))
      const pool = (await publicClient.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'getPool', args: [token, quote.address, fee] })) as Address
      setStatus({ kind: 'done', hash, pool })
      existing.refetch()
    } catch (e) {
      setStatus({ kind: 'error', msg: txError(e, L) })
    }
  }

  const ex = existing.data
  const sym = (s: string) => (s === 'WETH' ? 'ETH' : s)

  return (
    <div className="wrap">
      <PageHead
        title={L('Launch a pool', '发行池子')}
        sub={L('Give any token on Robinhood Chain a Uniswap v3 market against USDG or ETH. Set the opening price, then weave the first liquidity into it.', '为 Robinhood Chain 上的任何代币创建一个以 USDG 或 ETH 计价的 Uniswap v3 市场。设定开盘价格，然后为它编织第一笔流动性。')}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <section className="card flex flex-col gap-5 p-5" aria-label={L('New pool', '新池子')}>
          <div>
            <label htmlFor="tok" className="label mb-1.5 block">
              {L('Token address', '代币地址')}
            </label>
            <input id="tok" value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="0x…" spellCheck={false} autoComplete="off" className="input num" />
            <div className="mt-2 min-h-[18px] text-[11.5px]">
              {addr && !valid && <span className="text-ember-soft">{L('That is not an address.', '这不是有效地址。')}</span>}
              {valid && meta.isLoading && <span className="text-mute">{L('Reading the token…', '正在读取代币…')}</span>}
              {valid && meta.isError && <span className="text-ember-soft">{L('No ERC-20 token answers at this address on Robinhood Chain.', '在 Robinhood Chain 上此地址没有 ERC-20 代币。')}</span>}
              {meta.data && (
                <span className="text-mute">
                  <span className="font-semibold text-cream">{meta.data.symbol}</span> · {meta.data.name} · {meta.data.decimals} {L('decimals', '位小数')} ·{' '}
                  <a className="underline" href={explorerToken(token)} target="_blank" rel="noopener noreferrer">
                    {L('explorer', '浏览器')} ↗
                  </a>
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-6">
            <div>
              <span className="label mb-1.5 block">{L('Paired with', '配对')}</span>
              <Segmented label={L('Quote token', '计价代币')} value={quoteKey} onChange={setQuoteKey} options={[{ value: 'USDG', label: 'USDG' }, { value: 'WETH', label: 'ETH' }]} />
            </div>
            <div>
              <span className="label mb-1.5 block">{L('Fee tier', '费率')}</span>
              <Segmented label={L('Fee tier', '费率')} value={fee} onChange={setFee} options={FEE_TIERS.map((f) => ({ value: f, label: `${f / 10000}%` }))} />
            </div>
          </div>
          <div>
            <label htmlFor="px" className="label mb-1.5 block">
              {L('Opening price', '开盘价格')}: 1 {meta.data?.symbol ?? L('token', '代币')} =
            </label>
            <div className="relative">
              <input id="px" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0.0" className="input num pr-28 text-[18px]" disabled={!!ex?.initialized} />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-mute">
                {sym(quote.symbol)} {priceNum > 0 && quoteUsd ? `· ${fmtUsd(priceNum * quoteUsd, 4)}` : ''}
              </span>
            </div>
          </div>

          {ex?.initialized ? (
            <div className="rounded-xl border border-violet/30 bg-violet/[0.07] p-4 text-[12.5px]">
              <div className="font-semibold text-cream">{L('This pool already exists.', '该池子已存在。')}</div>
              <div className="num mt-1 text-mute">
                1 {meta.data?.symbol} = {fmtPrice(ex.price)} {sym(quote.symbol)}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/terminal?pool=${ex.pool}`} className="btn-primary">
                  {L('Weave into it', '为它编织')}
                </Link>
                <Link href={`/map?pool=${ex.pool}`} className="btn-ghost">
                  {L('See its depth', '查看深度')}
                </Link>
              </div>
            </div>
          ) : (
            <button onClick={create} disabled={status.kind === 'busy' || (!!w.address && (!meta.data || !sqrtPriceX96))} className="btn-primary w-full justify-center py-3 text-[13px]">
              {status.kind === 'busy' ? status.msg : !w.address ? L('Connect wallet', '连接钱包') : !meta.data ? L('Enter a token address', '请输入代币地址') : !sqrtPriceX96 ? L('Enter an opening price', '请输入开盘价格') : L(`Create ${meta.data.symbol} / ${sym(quote.symbol)} pool`, `创建 ${meta.data.symbol} / ${sym(quote.symbol)} 池子`)}
            </button>
          )}
          <div aria-live="polite" className="min-h-[18px] text-[12px]">
            {status.kind === 'done' && (
              <span className="text-violet-soft">
                {L('Pool created.', '池子已创建。')}{' '}
                <a className="underline" href={explorerTx(status.hash!)} target="_blank" rel="noopener noreferrer">
                  ↗
                </a>{' '}
                <Link className="underline" href={`/terminal?pool=${status.pool}`}>
                  {L('Now weave its first liquidity', '现在为它编织第一笔流动性')}
                </Link>
              </span>
            )}
            {status.kind === 'error' && <span className="text-ember-soft">{status.msg}</span>}
          </div>
        </section>
        <aside className="card p-5 text-[12.5px] leading-relaxed text-cream/85">
          <h2 className="card-title">{L('How a launch works', '发行流程')}</h2>
          <ol className="mt-3 list-decimal space-y-2.5 pl-4 marker:text-dim">
            <li>{L('The pool is created and priced by Uniswap’s own factory, in one transaction. PURL adds no contract and takes no fee.', '池子由 Uniswap 自己的工厂合约在一笔交易中创建并定价。PURL 不添加合约，也不收取费用。')}</li>
            <li>{L('An empty pool cannot trade. Weave the token above its opening price so buyers have something to buy.', '空池子无法交易。在开盘价格之上编织该代币，让买家有东西可买。')}</li>
            <li>{L('Anyone can create a pool for any token. A pool existing says nothing about whether the token is safe.', '任何人都可以为任何代币创建池子。池子存在并不代表代币安全。')}</li>
          </ol>
          {meta.data && w.address && <WalletBalance token={token} decimals={meta.data.decimals} symbol={meta.data.symbol} />}
          <Link href="/docs/launch" className="btn-ghost mt-5">
            {L('Read the launch guide', '阅读发行指南')}
          </Link>
        </aside>
      </div>
    </div>
  )
}

function WalletBalance({ token, decimals, symbol }: { token: Address; decimals: number; symbol: string }) {
  const { L } = useLang()
  const w = useWallet()
  const q = useQuery({ queryKey: ['bal', w.address, token], queryFn: () => publicClient.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [w.address!] }) })
  return (
    <div className="mt-5 rounded-xl border border-line bg-ink p-3">
      <div className="label">{L('You hold', '你持有')}</div>
      <div className="num mt-1">{q.data != null ? `${fmtAmount(Number(q.data) / 10 ** decimals)} ${symbol}` : '—'}</div>
    </div>
  )
}

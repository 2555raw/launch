'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { formatUnits, isAddress, parseUnits, type Address } from 'viem'
import { CHAIN_ID, ETH_USDG_POOL, POSITION_MANAGER, WETH, erc20Abi, explorerTx, publicClient, sameAddr } from '@/lib/chain'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { txError, useWallet } from '@/lib/wallet'
import { basePriceAt, baseIsToken0, buildMintCalls, depositToken, loadPool, planWeave, type Shape, type Side } from '@/lib/weave'
import { fmtAmount, fmtPrice, fmtUsd } from '@/lib/format'
import { usdPrice } from '@/lib/positions'
import { PageHead } from '../PageHead'
import { Segmented } from '../Segmented'

type Status = { kind: 'idle' } | { kind: 'busy'; msg: string } | { kind: 'done'; hash: string } | { kind: 'error'; msg: string }

export function Terminal() {
  const { L } = useLang()
  const params = useSearchParams()
  const w = useWallet()
  const qc = useQueryClient()
  const market = useMarket()
  const initialPool = params.get('pool')
  const [poolAddr, setPoolAddr] = useState<string>(initialPool && isAddress(initialPool) ? initialPool : ETH_USDG_POOL)
  const [side, setSide] = useState<Side>('sell')
  const [amount, setAmount] = useState('')
  const [steps, setSteps] = useState(12)
  const [range, setRange] = useState(() => Math.min(50, Math.max(1, Number(params.get('range')) || 6)))
  const [gap, setGap] = useState(0)
  const [shape, setShape] = useState<Shape>('even')
  const [native, setNative] = useState(true)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  const pool = useQuery({ queryKey: ['pool', poolAddr], queryFn: () => loadPool(poolAddr as Address), refetchInterval: 15_000, enabled: isAddress(poolAddr) })
  const p = pool.data
  const dep = p ? depositToken(p, side) : null
  const isWeth = !!dep && sameAddr(dep.token.address, WETH.address)
  const useNative = isWeth && native
  const base = p ? (baseIsToken0(p) ? p.token0 : p.token1) : null
  const quote = p ? (baseIsToken0(p) ? p.token1 : p.token0) : null
  const showSym = (s?: string) => (s === 'WETH' ? 'ETH' : s ?? '')

  const bal = useQuery({
    queryKey: ['bal', w.address, dep?.token.address, useNative],
    enabled: !!w.address && !!dep,
    refetchInterval: 20_000,
    queryFn: async () =>
      useNative
        ? publicClient.getBalance({ address: w.address! })
        : publicClient.readContract({ address: dep!.token.address, abi: erc20Abi, functionName: 'balanceOf', args: [w.address!] }),
  })

  const total = useMemo(() => {
    if (!dep) return 0n
    try {
      return amount ? parseUnits(amount.replace(/,/g, ''), dep.token.decimals) : 0n
    } catch {
      return -1n
    }
  }, [amount, dep])

  const plan = useMemo(() => (p && total > 0n ? planWeave(p, side, total, steps, range, gap, shape) : []), [p, side, total, steps, range, gap, shape])
  const previewPlan = useMemo(() => (p ? planWeave(p, side, 10n ** BigInt(dep?.token.decimals ?? 18), steps, range, gap, shape) : []), [p, side, steps, range, gap, shape, dep])
  const shown = plan.length ? plan : previewPlan
  const priceNow = p ? basePriceAt(p, p.tick) : 0
  const depUsd = dep ? usdPrice(dep.token.address, market.data) : 0
  const maxAmt = shown.reduce((m, s) => (s.amount > m ? s.amount : m), 0n)

  const stockIds = useMemo(() => new Set((market.data?.coins ?? []).filter((c) => c.isStock).map((c) => c.id.toLowerCase())), [market.data])
  const uniPools = useMemo(() => (market.data?.pools ?? []).filter((x) => x.isUniV3).slice(0, 40), [market.data])
  useEffect(() => setStatus({ kind: 'idle' }), [poolAddr, side])

  const insufficient = bal.data != null && total > 0n && total > (bal.data as bigint)
  const bad = total < 0n

  async function sign() {
    if (!p || !dep || !plan.length) return
    try {
      let account = w.address
      if (!account) account = await w.connect()
      if (!account) return
      setStatus({ kind: 'busy', msg: L('Switching to Robinhood Chain…', '正在切换到 Robinhood Chain…') })
      await w.ensureChain()
      const wc = w.client()
      if (!useNative) {
        const allowance = await publicClient.readContract({ address: dep.token.address, abi: erc20Abi, functionName: 'allowance', args: [account, POSITION_MANAGER] })
        if ((allowance as bigint) < total) {
          setStatus({ kind: 'busy', msg: L(`Approve ${showSym(dep.token.symbol)} in your wallet…`, `请在钱包中授权 ${showSym(dep.token.symbol)}…`) })
          const h = await wc.writeContract({ account, chain: wc.chain, address: dep.token.address, abi: erc20Abi, functionName: 'approve', args: [POSITION_MANAGER, total] })
          setStatus({ kind: 'busy', msg: L('Waiting for the approval to land…', '等待授权上链…') })
          await publicClient.waitForTransactionReceipt({ hash: h })
        }
      }
      const tx = buildMintCalls(p, side, plan, account, useNative)
      setStatus({ kind: 'busy', msg: L(`Sign the weave: ${plan.length} positions in one transaction…`, `签署编织：一笔交易中 ${plan.length} 个仓位…`) })
      const hash = await wc.sendTransaction({ account, chain: wc.chain, to: tx.to, data: tx.data, value: tx.value })
      setStatus({ kind: 'busy', msg: L('Waiting for the block…', '等待出块…') })
      const r = await publicClient.waitForTransactionReceipt({ hash })
      if (r.status !== 'success') throw new Error(L('The transaction reverted. Price may have moved into the first step; try again.', '交易被回滚。价格可能已进入第一个档位，请重试。'))
      setStatus({ kind: 'done', hash })
      setAmount('')
      qc.invalidateQueries({ queryKey: ['positions'] })
      qc.invalidateQueries({ queryKey: ['bal'] })
    } catch (e) {
      setStatus({ kind: 'error', msg: txError(e, L) })
    }
  }

  const buttonLabel = !w.address
    ? L('Connect wallet', '连接钱包')
    : w.chainId !== CHAIN_ID
      ? L('Switch to Robinhood Chain and sign', '切换到 Robinhood Chain 并签名')
      : bad
        ? L('Enter a valid amount', '请输入有效金额')
        : !plan.length
          ? L('Enter an amount', '请输入金额')
          : insufficient
            ? L(`Not enough ${showSym(dep?.token.symbol)}`, `${showSym(dep?.token.symbol)} 余额不足`)
            : L(`Sign weave · ${plan.length} steps`, `签署编织 · ${plan.length} 个档位`)

  return (
    <div className="wrap">
      <PageHead
        title={L('Terminal', '终端')}
        sub={L('Split one deposit into many Uniswap v3 price steps and sign it once. Every step is its own position NFT, minted to your wallet.', '把一笔存款拆分到多个 Uniswap v3 价格档位，只需签名一次。每个档位都是独立的仓位 NFT，直接铸造到你的钱包。')}
      />
      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        <section className="card flex flex-col gap-5 p-5" aria-label={L('Weave settings', '编织设置')}>
          <div>
            <label htmlFor="pool" className="label mb-1.5 block">
              {L('Pool', '池子')}
            </label>
            <select id="pool" value={poolAddr} onChange={(e) => setPoolAddr(e.target.value)} className="input appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2210%22 height=%226%22><path d=%22M1 1l4 4 4-4%22 stroke=%22%23a99b98%22 fill=%22none%22/></svg>')] bg-[right_12px_center] bg-no-repeat pr-8">
              {!uniPools.some((x) => sameAddr(x.address, poolAddr)) && <option value={poolAddr}>{p ? `${showSym(p.token0.symbol)} / ${showSym(p.token1.symbol)} ${p.fee / 10000}%` : poolAddr}</option>}
              {[
                { label: L('Robinhood stock tokens', 'Robinhood 股票代币'), rows: uniPools.filter((x) => stockIds.has(x.base.toLowerCase()) || stockIds.has(x.quote.toLowerCase())) },
                { label: L('Coins', '代币'), rows: uniPools.filter((x) => !stockIds.has(x.base.toLowerCase()) && !stockIds.has(x.quote.toLowerCase())) },
              ].map((g) =>
                g.rows.length ? (
                  <optgroup key={g.label} label={g.label}>
                    {g.rows.map((x) => (
                      <option key={x.address} value={x.address}>
                        {x.name.replace('WETH', 'ETH')} · {fmtUsd(x.liquidityUsd)}
                      </option>
                    ))}
                  </optgroup>
                ) : null,
              )}
            </select>
            <p className="mt-1.5 text-[10.5px] text-dim">{L('Uniswap v3 pools on Robinhood Chain, deepest first by trades.', 'Robinhood Chain 上的 Uniswap v3 池子。')}</p>
          </div>

          <div>
            <span className="label mb-1.5 block">{L('What the weave does', '编织方式')}</span>
            <Segmented
              label={L('Side', '方向')}
              value={side}
              onChange={setSide}
              options={[
                { value: 'sell', label: L(`Sell ${showSym(base?.symbol)} as it rises`, `${showSym(base?.symbol)} 上涨时卖出`) },
                { value: 'buy', label: L(`Buy ${showSym(base?.symbol)} as it falls`, `${showSym(base?.symbol)} 下跌时买入`) },
              ]}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="amt" className="label">
                {L('Deposit', '存入')} {showSym(useNative ? 'ETH' : dep?.token.symbol)}
              </label>
              {w.address && bal.data != null && dep && (
                <button className="text-[10.5px] text-mute hover:text-cream" onClick={() => setAmount(formatUnits(useNative ? ((bal.data as bigint) * 98n) / 100n : (bal.data as bigint), dep.token.decimals))}>
                  {L('Balance', '余额')} <span className="num">{fmtAmount(Number(formatUnits(bal.data as bigint, dep.token.decimals)))}</span> · {L('Max', '最大')}
                </button>
              )}
            </div>
            <div className="relative">
              <input id="amt" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0.0" className="input num pr-24 text-[18px]" />
              <span className="num absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-mute">{total > 0n && depUsd ? fmtUsd(Number(formatUnits(total, dep!.token.decimals)) * depUsd) : ''}</span>
            </div>
            {isWeth && (
              <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11.5px] text-mute">
                <input type="checkbox" checked={native} onChange={(e) => setNative(e.target.checked)} className="accent-violet" />
                {L('Pay with ETH (wrapped for you inside the same transaction)', '使用 ETH 支付（在同一笔交易中自动包装）')}
              </label>
            )}
          </div>

          <Slider id="steps" label={L('Steps', '档位数')} value={steps} min={2} max={40} step={1} onChange={setSteps} fmt={(v) => `${v}`} />
          <Slider id="range" label={side === 'sell' ? L('Reach above the price', '向上覆盖范围') : L('Reach below the price', '向下覆盖范围')} value={range} min={1} max={50} step={0.5} onChange={setRange} fmt={(v) => `${v}%`} />
          <Slider id="gap" label={L('Gap before the first step', '首个档位前的间隔')} value={gap} min={0} max={10} step={0.25} onChange={setGap} fmt={(v) => `${v}%`} />

          <div>
            <span className="label mb-1.5 block">{L('Shape', '分布形状')}</span>
            <Segmented size="sm" label={L('Shape', '分布形状')} value={shape} onChange={setShape} options={[{ value: 'even', label: L('Even', '均匀') }, { value: 'near', label: L('More near price', '靠近价格更多') }, { value: 'far', label: L('More far out', '远离价格更多') }]} />
          </div>

          <button onClick={sign} disabled={status.kind === 'busy' || (!!w.address && (!plan.length || insufficient || bad))} className="btn-primary w-full justify-center py-3 text-[13px]">
            {status.kind === 'busy' ? status.msg : buttonLabel}
          </button>
          <div aria-live="polite" className="-mt-2 min-h-[18px] text-[11.5px]">
            {status.kind === 'done' && (
              <span className="text-violet-soft">
                {L('Weave landed.', '编织已上链。')}{' '}
                <a className="underline" href={explorerTx(status.hash)} target="_blank" rel="noopener noreferrer">
                  {L('Transaction', '交易')} ↗
                </a>{' '}
                ·{' '}
                <Link className="underline" href="/positions">
                  {L('See positions', '查看仓位')}
                </Link>
              </span>
            )}
            {status.kind === 'error' && <span className="text-ember-soft">{status.msg}</span>}
          </div>
        </section>

        <section className="card min-w-0 p-5" aria-label={L('Weave preview', '编织预览')}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="label">{p ? `${showSym(base?.symbol)} ${L('in', '以')} ${showSym(quote?.symbol)} ${L('now', '计价，当前')}` : L('Reading the pool…', '正在读取池子…')}</div>
              <div className="num mt-1 text-[30px] leading-none">{p ? fmtPrice(priceNow) : '—'}</div>
            </div>
            {p && (
              <div className="text-right text-[11px] text-mute">
                <div>
                  {L('Fee tier', '费率')} <span className="num text-cream">{p.fee / 10000}%</span> · {L('tick spacing', 'tick 间距')} <span className="num text-cream">{p.spacing}</span>
                </div>
                <div className="num mt-0.5 text-dim">{p.address.slice(0, 10)}…</div>
              </div>
            )}
          </div>
          {pool.isError && <p className="mt-4 text-[12px] text-ember-soft">{L('That address did not answer as a Uniswap v3 pool.', '该地址不是有效的 Uniswap v3 池子。')}</p>}

          {/* step bars */}
          <div className="mt-6 flex h-[220px] items-end gap-[3px]" role="img" aria-label={L(`${shown.length} steps planned`, `计划 ${shown.length} 个档位`)}>
            {(dep?.above ? shown : [...shown].reverse()).map((s, i) => {
              const h = maxAmt ? Number((s.amount * 1000n) / maxAmt) / 10 : 0
              return (
                <div key={i} className="group relative flex flex-1 flex-col justify-end" style={{ height: '100%' }}>
                  <div className={`w-full rounded-t-[3px] transition-all duration-500 ${side === 'sell' ? 'bg-gradient-to-t from-violet-deep to-violet-soft' : 'bg-gradient-to-t from-ember-deep to-ember-soft'} ${plan.length ? '' : 'opacity-40'}`} style={{ height: `${Math.max(3, h)}%` }} />
                </div>
              )
            })}
          </div>
          <div className="mt-2 flex justify-between text-[10.5px] text-mute">
            <span>{dep?.above ? L('nearest the price', '最靠近价格') : L('nearest the price', '最靠近价格')} →</span>
            <span>{L('farthest', '最远')}</span>
          </div>

          <div className="scroll-thin mt-5 max-h-[300px] overflow-auto rounded-xl border border-line">
            <table className="w-full text-left text-[12px]">
              <thead className="sticky top-0 bg-ink-2 text-[10.5px] text-mute">
                <tr>
                  <th className="px-3 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">{L('Price range', '价格区间')}</th>
                  <th className="px-3 py-2 text-right font-medium">{L('Deposit', '存入')}</th>
                  <th className="px-3 py-2 text-right font-medium">{side === 'sell' ? L('Gets back if crossed', '穿过后获得') : L('Gets if crossed', '穿过后获得')}</th>
                </tr>
              </thead>
              <tbody>
                {(dep?.above ? shown : [...shown].reverse()).map((s, i) => {
                  const amt = dep ? Number(formatUnits(s.amount, dep.token.decimals)) : 0
                  const mid = Math.sqrt(s.priceA * s.priceB) // fills at the geometric mean of the range
                  const out = side === 'sell' ? amt * mid : amt / mid
                  return (
                    <tr key={i} className="border-t border-line">
                      <td className="num px-3 py-2 text-dim">{i + 1}</td>
                      <td className="num px-3 py-2">
                        {fmtPrice(s.priceA)} – {fmtPrice(s.priceB)}
                      </td>
                      <td className="num px-3 py-2 text-right">{plan.length ? `${fmtAmount(amt)} ${showSym(dep?.token.symbol)}` : '—'}</td>
                      <td className="num px-3 py-2 text-right text-mute">{plan.length ? `≈ ${fmtAmount(out)} ${showSym(side === 'sell' ? quote?.symbol : base?.symbol)}` : '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-[10.5px] leading-relaxed text-dim">
            {L(
              'Each step is a single-sided Uniswap v3 position. Steps you cross earn the pool fee while price is inside them; if price returns, the trade reverses. If price moves into the first step before your transaction lands, the transaction reverts and nothing is spent but gas.',
              '每个档位都是单边的 Uniswap v3 仓位。价格处于档位内时会赚取池子手续费；如果价格回来，交易会反向。如果在交易上链前价格已进入第一个档位，交易会回滚，除 gas 外不会花费任何资产。',
            )}
          </p>
        </section>
      </div>
    </div>
  )
}

function Slider({ id, label, value, min, max, step, onChange, fmt }: { id: string; label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt: (v: number) => string }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="label">
          {label}
        </label>
        <span className="num text-[12px] text-cream">{fmt(value)}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-violet" />
    </div>
  )
}

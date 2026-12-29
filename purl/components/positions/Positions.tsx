'use client'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { encodeFunctionData } from 'viem'
import { MAX_UINT128, POSITION_MANAGER, explorerTx, positionManagerAbi, publicClient } from '@/lib/chain'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { txError, useWallet } from '@/lib/wallet'
import { orient, positionUsd, usePositions, type Position } from '@/lib/positions'
import { fmtAmount, fmtPrice, fmtUsd } from '@/lib/format'
import { PageHead } from '../PageHead'
import { Segmented } from '../Segmented'
import { ConnectButton } from '../ConnectButton'
import { Holdings } from './Holdings'

const sym = (s: string) => (s === 'WETH' ? 'ETH' : s)

export function Positions() {
  const { L } = useLang()
  const w = useWallet()
  const m = useMarket()
  const q = usePositions(w.address)
  const [filter, setFilter] = useState<'open' | 'all'>('open')
  const list = useMemo(() => (q.data ?? []).filter((p) => filter === 'all' || p.liquidity > 0n || p.fees0 > 0 || p.fees1 > 0), [q.data, filter])

  // group into weaves: same pool
  const groups = useMemo(() => {
    const g = new Map<string, Position[]>()
    for (const p of list) g.set(p.pool, [...(g.get(p.pool) ?? []), p])
    return [...g.entries()].map(([pool, ps]) => ({ pool, ps: ps.sort((a, b) => a.tickLower - b.tickLower) }))
  }, [list])

  const total = list.reduce((s, p) => {
    const u = positionUsd(p, m.data)
    return { v: s.v + u.value, f: s.f + u.fees }
  }, { v: 0, f: 0 })

  return (
    <div className="wrap">
      <PageHead
        title={L('Positions', '仓位')}
        sub={L('Your stock tokens and coins with live value and gain or loss, then every Uniswap v3 liquidity position in your wallet, read straight from Robinhood Chain.', '你的股票代币和币，实时显示价值与盈亏；下方是钱包中所有 Uniswap v3 流动性仓位，直接读取自 Robinhood Chain。')}
        right={w.address ? <Segmented label={L('Filter', '筛选')} value={filter} onChange={setFilter} options={[{ value: 'open', label: L('Open', '持仓中') }, { value: 'all', label: L('All, with closed', '全部（含已关闭）') }]} /> : null}
      />
      {w.address && <Holdings address={w.address} />}
      {!w.address ? (
        <div className="card flex flex-col items-center px-6 py-20 text-center">
          <h2 className="text-[20px] font-medium tracking-[-0.03em]">{L('Connect to see your positions', '连接钱包以查看你的仓位')}</h2>
          <p className="mt-2 max-w-[420px] text-[13px] text-mute">{L('Nothing leaves your browser: the page reads the chain with your public address.', '不会有任何数据离开你的浏览器：页面只用你的公开地址读取链上数据。')}</p>
          <ConnectButton className="mt-6" />
        </div>
      ) : q.isLoading ? (
        <div className="grid gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card h-36 animate-pulse" />
          ))}
        </div>
      ) : q.isError ? (
        <div className="card p-8 text-center text-[13px] text-ember-soft">
          {L('The chain did not answer. ', '链上未响应。')}
          <button className="underline" onClick={() => q.refetch()}>
            {L('Try again', '重试')}
          </button>
        </div>
      ) : !list.length ? (
        <div className="card flex flex-col items-center px-6 py-20 text-center">
          <h2 className="text-[20px] font-medium tracking-[-0.03em]">{L('No open positions yet', '还没有持仓')}</h2>
          <p className="mt-2 max-w-[420px] text-[13px] text-mute">{L('Build a weave in the terminal and its steps show up here.', '在终端中创建一个编织，它的档位会显示在这里。')}</p>
          <Link href="/terminal" className="btn-primary mt-6">
            {L('Open the terminal', '打开终端')}
          </Link>
        </div>
      ) : (
        <>
          <div className="card mb-4 grid grid-cols-3 divide-x divide-line">
            {[
              [L('Value now', '当前价值'), fmtUsd(total.v)],
              [L('Uncollected fees', '未领取手续费'), fmtUsd(total.f, 2)],
              [L('Positions', '仓位数'), String(list.length)],
            ].map(([k, v]) => (
              <div key={k} className="p-4">
                <div className="label">{k}</div>
                <div className="num mt-1 text-[20px]">{v}</div>
              </div>
            ))}
          </div>
          <div className="grid gap-4">
            {groups.map((g) => (
              <PoolGroup key={g.pool} ps={g.ps} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function PoolGroup({ ps }: { ps: Position[] }) {
  const { L } = useLang()
  const m = useMarket()
  const first = ps[0]
  const lo = Math.min(...ps.map((p) => p.tickLower))
  const hi = Math.max(...ps.map((p) => p.tickUpper))
  const pad = Math.max(1, (hi - lo) * 0.08)
  const x = (t: number) => ((t - (lo - pad)) / (hi - lo + 2 * pad)) * 100
  const nowX = Math.max(0, Math.min(100, x(first.tick)))
  const o = orient(first)
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
        <h2 className="card-title">
          {sym(o.base.symbol)} / {sym(o.quote.symbol)} <span className="num ml-1 text-[11px] font-normal text-mute">{first.fee / 10000}%</span>
        </h2>
        <div className="num text-[11.5px] text-mute">
          {L('price', '价格')} {fmtPrice(o.now)} {sym(o.quote.symbol)}
        </div>
      </div>
      <div className={`relative mx-4 mt-4 h-10 rounded-md bg-ink ${o.flip ? '-scale-x-100' : ''}`} aria-hidden>
        {ps.map((p) => (
          <span
            key={String(p.id)}
            className={`absolute bottom-1 top-1 rounded-[3px] ${p.liquidity === 0n ? 'bg-white/10' : p.tickUpper <= p.tick ? 'bg-ember/80' : p.tickLower > p.tick ? 'bg-violet/80' : 'bg-cream'}`}
            style={{ left: `${x(p.tickLower)}%`, width: `max(2px, calc(${x(p.tickUpper) - x(p.tickLower)}% - 2px))` }}
          />
        ))}
        <span className="absolute -bottom-1 -top-1 w-px bg-cream shadow-[0_0_10px_#fff]" style={{ left: `${nowX}%` }} />
      </div>
      <div className="scroll-thin overflow-x-auto">
        <table className="mt-3 w-full min-w-[720px] text-left text-[12px]">
          <thead className="text-[10.5px] text-mute">
            <tr className="border-b border-line">
              <th className="px-4 py-2 font-medium">NFT</th>
              <th className="px-4 py-2 font-medium">{L('Range', '区间')}</th>
              <th className="px-4 py-2 font-medium">{L('Holds', '持有')}</th>
              <th className="px-4 py-2 text-right font-medium">{L('Value', '价值')}</th>
              <th className="px-4 py-2 text-right font-medium">{L('Fees', '手续费')}</th>
              <th className="px-4 py-2 text-right font-medium">
                <span className="sr-only">{L('Actions', '操作')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ps.map((p) => (
              <Row key={String(p.id)} p={p} m={m.data} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Row({ p, m }: { p: Position; m: ReturnType<typeof useMarket>['data'] }) {
  const { L } = useLang()
  const w = useWallet()
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string; hash?: string } | null>(null)
  const u = positionUsd(p, m)
  const state = p.liquidity === 0n ? L('Closed', '已关闭') : p.inRange ? L('In range', '区间内') : p.tickUpper <= p.tick ? L('Below price', '低于价格') : L('Above price', '高于价格')
  const hasFees = p.fees0 > 0 || p.fees1 > 0

  async function run(kind: 'collect' | 'remove') {
    if (!w.address) return
    setMsg(null)
    try {
      setBusy(kind)
      await w.ensureChain()
      const wc = w.client()
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200)
      const calls: `0x${string}`[] = []
      if (kind === 'remove' && p.liquidity > 0n) {
        // 1% below what the position holds now, so a moved price cannot drain it on the way out
        const min0 = BigInt(Math.floor(p.amount0 * 0.99 * 10 ** p.token0.decimals))
        const min1 = BigInt(Math.floor(p.amount1 * 0.99 * 10 ** p.token1.decimals))
        calls.push(encodeFunctionData({ abi: positionManagerAbi, functionName: 'decreaseLiquidity', args: [{ tokenId: p.id, liquidity: p.liquidity, amount0Min: min0 > 0n ? min0 : 0n, amount1Min: min1 > 0n ? min1 : 0n, deadline }] }))
      }
      calls.push(encodeFunctionData({ abi: positionManagerAbi, functionName: 'collect', args: [{ tokenId: p.id, recipient: w.address, amount0Max: MAX_UINT128, amount1Max: MAX_UINT128 }] }))
      const hash = await wc.sendTransaction({ account: w.address, chain: wc.chain, to: POSITION_MANAGER, data: encodeFunctionData({ abi: positionManagerAbi, functionName: 'multicall', args: [calls] }) })
      const r = await publicClient.waitForTransactionReceipt({ hash })
      if (r.status !== 'success') throw new Error(L('The transaction reverted.', '交易被回滚。'))
      setMsg({ ok: true, text: kind === 'collect' ? L('Fees collected.', '手续费已领取。') : L('Position removed.', '仓位已移除。'), hash })
      qc.invalidateQueries({ queryKey: ['positions'] })
    } catch (e) {
      setMsg({ ok: false, text: txError(e, L) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <tr className="border-b border-line align-middle">
        <td className="num px-4 py-2.5 text-mute">#{String(p.id)}</td>
        <td className="px-4 py-2.5">
          <div className="num">
            {fmtPrice(orient(p).lower)} – {fmtPrice(orient(p).upper)}
          </div>
          <div className={`text-[10.5px] ${p.inRange ? 'text-yarn-lime' : 'text-mute'}`}>{state}</div>
        </td>
        <td className="num px-4 py-2.5 text-[11.5px]">
          {p.amount0 > 0 && (
            <div>
              {fmtAmount(p.amount0)} {sym(p.token0.symbol)}
            </div>
          )}
          {p.amount1 > 0 && (
            <div>
              {fmtAmount(p.amount1)} {sym(p.token1.symbol)}
            </div>
          )}
          {!p.amount0 && !p.amount1 && <span className="text-dim">—</span>}
        </td>
        <td className="num px-4 py-2.5 text-right">{u.priced ? fmtUsd(u.value, 2) : '—'}</td>
        <td className="num px-4 py-2.5 text-right text-[11.5px]">
          {hasFees ? (
            <>
              <div>{u.priced ? fmtUsd(u.fees, 2) : ''}</div>
              <div className="text-[10px] text-dim">
                {fmtAmount(p.fees0)} {sym(p.token0.symbol)} · {fmtAmount(p.fees1)} {sym(p.token1.symbol)}
              </div>
            </>
          ) : (
            <span className="text-dim">0</span>
          )}
        </td>
        <td className="px-4 py-2.5 text-right">
          <div className="inline-flex gap-1.5">
            <button className="btn-ghost px-3 py-1 text-[11px]" disabled={!!busy || !hasFees} onClick={() => run('collect')}>
              {busy === 'collect' ? L('Collecting…', '领取中…') : L('Collect', '领取')}
            </button>
            <button className="btn-ghost px-3 py-1 text-[11px]" disabled={!!busy || p.liquidity === 0n} onClick={() => run('remove')}>
              {busy === 'remove' ? L('Removing…', '移除中…') : L('Remove', '移除')}
            </button>
          </div>
        </td>
      </tr>
      {msg && (
        <tr>
          <td colSpan={6} className={`px-4 pb-3 text-[11.5px] ${msg.ok ? 'text-violet-soft' : 'text-ember-soft'}`}>
            {msg.text}{' '}
            {msg.hash && (
              <a className="underline" href={explorerTx(msg.hash)} target="_blank" rel="noopener noreferrer">
                ↗
              </a>
            )}
          </td>
        </tr>
      )}
    </>
  )
}

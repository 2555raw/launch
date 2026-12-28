'use client'
import Link from 'next/link'
import { useState } from 'react'
import type { Address } from 'viem'
import { useLang } from '@/lib/i18n'
import { CIRCLES } from '@/lib/circles'
import { circlesAbi, circlesBytecode } from '@/lib/circlesArtifact'
import { useCircleWeight, useCirclesAddress, useCirclesState, useMyCircle } from '@/lib/circlesChain'
import { explorerAddr, explorerTx, publicClient, sameAddr, shortAddr } from '@/lib/chain'
import { fmtUsd } from '@/lib/format'
import { useMarket } from '@/lib/hooks'
import { txError, useWallet } from '@/lib/wallet'
import { PageHead } from '../PageHead'
import { KnitAvatar, KnitBanner } from '../Knit'
import { Reveal } from '../Reveal'

type Msg = { ok: boolean; text: string; hash?: string } | null

export function CirclesPage() {
  const { L } = useLang()
  const w = useWallet()
  const market = useMarket()
  const { address, fromEnv, remember } = useCirclesAddress()
  const state = useCirclesState(address)
  const mine = useMyCircle(address, w.address)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<Msg>(null)

  async function send(key: string, fn: (wc: ReturnType<typeof w.client>, me: Address) => Promise<`0x${string}`>) {
    setMsg(null)
    try {
      let me = w.address
      if (!me) me = await w.connect()
      if (!me) return
      setBusy(key)
      await w.ensureChain()
      const hash = await fn(w.client(), me)
      const r = await publicClient.waitForTransactionReceipt({ hash })
      if (r.status !== 'success') throw new Error(L('The transaction reverted.', '交易被回滚。'))
      await Promise.all([state.refetch(), mine.refetch()])
      return r
    } catch (e) {
      setMsg({ ok: false, text: txError(e, L) })
    } finally {
      setBusy(null)
    }
  }

  async function deploy() {
    const r = await send('deploy', (wc, me) => wc.deployContract({ account: me, chain: wc.chain, abi: circlesAbi, bytecode: circlesBytecode }))
    if (r?.contractAddress) {
      remember(r.contractAddress)
      setMsg({ ok: true, hash: r.transactionHash, text: L(`Circle contract deployed at ${r.contractAddress}.`, `圈子合约已部署在 ${r.contractAddress}。`) })
    }
  }
  const join = (i: number) =>
    send(`join-${i}`, (wc, me) => wc.writeContract({ account: me, chain: wc.chain, address: address!, abi: circlesAbi, functionName: 'join', args: [i] })).then(
      (r) => r && setMsg({ ok: true, hash: r.transactionHash, text: L(`You joined ${CIRCLES[i].name}.`, `你已加入 ${CIRCLES[i].name}。`) }),
    )
  const leave = () =>
    send('leave', (wc, me) => wc.writeContract({ account: me, chain: wc.chain, address: address!, abi: circlesAbi, functionName: 'leave' })).then(
      (r) => r && setMsg({ ok: true, hash: r.transactionHash, text: L('You left your circle.', '你已离开圈子。') }),
    )

  return (
    <div className="wrap">
      <PageHead
        title={L('Circles', '圈子')}
        sub={L('Knit together with up to 32 people. A circle ranks by the value inside its members’ Uniswap v3 positions, and the NFTs never leave anyone’s wallet.', '最多与 32 人一起编织。圈子按成员 Uniswap v3 仓位中的价值排名，NFT 永远不会离开任何人的钱包。')}
      />

      {!address ? (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-yarn-orange/30 bg-yarn-orange/[0.06] px-4 py-3 text-[12.5px] text-cream/90 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <strong className="font-semibold text-yarn-orange">{L('Contract not deployed yet.', '合约尚未部署。')}</strong>{' '}
            {L('Deploy the circle contract from your wallet to open circles. It holds no funds and costs only gas.', '从你的钱包部署圈子合约即可开放圈子。合约不托管任何资金，只需支付 gas。')}{' '}
            <Link href="/docs/circles" className="underline underline-offset-2">
              {L('How circles work', '圈子如何运作')}
            </Link>
          </p>
          <button className="btn-primary shrink-0" onClick={deploy} disabled={!!busy}>
            {busy === 'deploy' ? L('Confirm in your wallet…', '请在钱包中确认…') : L('Deploy circle contract', '部署圈子合约')}
          </button>
        </div>
      ) : (
        <div className="mb-4 flex flex-col gap-2 rounded-xl border border-line bg-ink-2 px-4 py-3 text-[12px] text-mute sm:flex-row sm:items-center sm:justify-between">
          <span>
            <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-yarn-lime align-middle" />
            {L('Live on Robinhood Chain', 'Robinhood Chain 上已上线')} ·{' '}
            <a className="num text-cream underline-offset-2 hover:underline" href={explorerAddr(address)} target="_blank" rel="noopener noreferrer">
              {shortAddr(address)}
            </a>
          </span>
          {!fromEnv && (
            <span className="text-[11px] text-yarn-orange">
              {L('Saved in this browser only. Set NEXT_PUBLIC_CIRCLES_ADDRESS so everyone sees it.', '仅保存在此浏览器中。设置 NEXT_PUBLIC_CIRCLES_ADDRESS 后所有人都能看到。')}
            </span>
          )}
        </div>
      )}

      {msg && (
        <div role="status" className={`mb-4 rounded-xl border px-4 py-3 text-[12.5px] ${msg.ok ? 'border-yarn-lime/30 bg-yarn-lime/[0.06] text-cream' : 'border-ember/40 bg-ember/[0.07] text-cream'}`}>
          {msg.text}{' '}
          {msg.hash && (
            <a className="underline underline-offset-2" href={explorerTx(msg.hash)} target="_blank" rel="noopener noreferrer">
              {L('View transaction', '查看交易')}
            </a>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CIRCLES.map((c, i) => (
          <Reveal key={c.slug} delay={i * 60}>
            <CircleCard
              index={i}
              members={state.data?.members[i]}
              captain={state.data?.captains[i]}
              live={!!address}
              mine={mine.data ?? null}
              me={w.address}
              busy={busy}
              onJoin={() => join(i)}
              onLeave={leave}
              market={market.data}
            />
          </Reveal>
        ))}
        <Reveal delay={CIRCLES.length * 60}>
          <article className="card flex h-full flex-col justify-center rounded-2xl border-dashed p-6">
            <h2 className="text-[16px] font-semibold tracking-[-0.02em]">{L('Bring a weave', '带上你的编织')}</h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-mute">
              {L('A circle counts positions its members already own. Build a weave and it adds to your circle’s weight right away.', '圈子统计成员已持有的仓位。创建一个编织，它会立即计入你所在圈子的权重。')}
            </p>
            <Link href="/terminal" className="btn-primary mt-5 self-start">
              {L('Build a weave', '开始编织')}
            </Link>
          </article>
        </Reveal>
      </div>
    </div>
  )
}

function CircleCard(props: {
  index: number
  members?: Address[]
  captain?: Address
  live: boolean
  mine: number | null
  me: Address | null
  busy: string | null
  onJoin: () => void
  onLeave: () => void
  market?: Parameters<typeof useCircleWeight>[1]
}) {
  const { L } = useLang()
  const c = CIRCLES[props.index]
  const weight = useCircleWeight(props.members, props.market)
  const n = props.members?.length ?? 0
  const hasCaptain = props.captain && !/^0x0+$/.test(props.captain)
  const inThis = props.mine === props.index
  return (
    <article id={c.slug} className="card scroll-mt-28 overflow-hidden">
      <KnitBanner seed={c.name} className="h-20 w-full" />
      <div className="-mt-6 px-4 pb-4">
        <KnitAvatar seed={c.name} size={48} className="ring-4 ring-ink-2" />
        <h2 className="mt-3 text-[16px] font-semibold tracking-[-0.02em]">{c.name}</h2>
        <p className="mt-1 text-[12.5px] text-mute">{L(c.en, c.zh)}</p>
        <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line text-center">
          {[
            [L('Members', '成员'), `${n} / 32`],
            [L('Weight', '权重'), n ? (weight.data != null ? fmtUsd(weight.data) : '…') : '$0'],
            [L('Captain', '队长'), hasCaptain ? (sameAddr(props.captain, props.me ?? '') ? L('You', '你') : shortAddr(props.captain!)) : L('Open', '空缺')],
          ].map(([k, v]) => (
            <div key={k} className="bg-ink-2 px-2 py-2.5">
              <dt className="text-[10px] text-mute">{k}</dt>
              <dd className="num mt-0.5 truncate text-[12.5px]">{v}</dd>
            </div>
          ))}
        </dl>
        {!props.live ? (
          <Link href="/docs/circles" className="btn-ghost mt-4 w-full justify-center">
            {L('Read how circles work', '了解圈子如何运作')}
          </Link>
        ) : inThis ? (
          <button className="btn-ghost mt-4 w-full justify-center" onClick={props.onLeave} disabled={!!props.busy}>
            {props.busy === 'leave' ? L('Confirm in your wallet…', '请在钱包中确认…') : L('Leave circle', '离开圈子')}
          </button>
        ) : (
          <button
            className="btn-primary mt-4 w-full justify-center"
            onClick={props.onJoin}
            disabled={!!props.busy || n >= 32 || props.mine != null}
            title={props.mine != null ? L('Leave your circle first.', '请先离开当前圈子。') : undefined}
          >
            {props.busy === `join-${props.index}`
              ? L('Confirm in your wallet…', '请在钱包中确认…')
              : n >= 32
                ? L('Full', '已满')
                : props.mine != null
                  ? L('In another circle', '已在其他圈子')
                  : hasCaptain
                    ? L('Join circle', '加入圈子')
                    : L('Join as captain', '以队长身份加入')}
          </button>
        )}
      </div>
    </article>
  )
}

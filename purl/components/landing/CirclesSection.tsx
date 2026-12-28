'use client'
import Link from 'next/link'
import { useLang } from '@/lib/i18n'
import { CIRCLES } from '@/lib/circles'
import { useCirclesAddress, useCirclesState } from '@/lib/circlesChain'
import { KnitAvatar } from '../Knit'
import { Reveal } from '../Reveal'

export function CirclesList({ compact = false }: { compact?: boolean }) {
  const { L } = useLang()
  const { address } = useCirclesAddress()
  const st = useCirclesState(address)
  return (
    <ul className="divide-y divide-line">
      {CIRCLES.map((c, i) => (
        <li key={c.slug}>
          <Link href={`/circles#${c.slug}`} className="group flex items-center gap-3 py-3 transition-colors">
            <KnitAvatar seed={c.name} size={compact ? 30 : 32} />
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-semibold text-cream group-hover:text-violet-soft">{c.name}</div>
              <div className="truncate text-[11px] text-mute">
                {address
                  ? compact
                    ? st.data && !/^0x0+$/.test(st.data.captains[i]) ? L('Has a captain', '已有队长') : L('Open: needs a captain', '开放中：等待队长')
                    : L(c.en, c.zh)
                  : compact
                    ? L('Open: needs a captain', '开放中：等待队长')
                    : `${L(c.en, c.zh)} ${L('Opens with the circle contract.', '圈子合约上线后开放。')}`}
              </div>
            </div>
            <span className="num shrink-0 text-[11.5px] text-cream">
              {st.data ? st.data.counts[i] : 0} / 32
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function CirclesSection() {
  const { L, lang } = useLang()
  return (
    <section className="pt-28 sm:pt-36" aria-labelledby="circles-title">
      <div className="wrap-narrow grid grid-cols-1 items-center gap-10 sm:grid-cols-2">
        <Reveal className="min-w-0">
          <h2 id="circles-title" className="text-[34px] font-medium tracking-[-0.045em] sm:text-[40px]">
            {lang === 'zh' ? '和圈子一起编织' : 'Knit with a circle'}
          </h2>
          <p className="mt-4 max-w-[400px] text-[13px] leading-[1.6] text-cream/80">
            {L(
              'Up to 32 members knit together on Robinhood Chain. Joining moves nothing: your position NFTs stay in your wallet and the circle ranks by the value inside them.',
              '最多 32 名成员在 Robinhood Chain 上一起编织。加入不会转移任何资产：你的仓位 NFT 仍在你的钱包中，圈子按其中的价值排名。',
            )}
          </p>
          <p className="mt-4 max-w-[400px] text-[13px] leading-[1.6] text-cream/80">
            {L(
              'The circle contract holds no funds: it only records who is in which circle. Every count here is read from it.',
              '圈子合约不托管任何资金，只记录谁在哪个圈子。这里的每个数字都读自该合约。',
            )}
          </p>
          <Link href="/circles" className="btn-ghost mt-6">
            {L('Open the circle board', '打开圈子看板')}
          </Link>
        </Reveal>
        <Reveal delay={120} className="min-w-0">
          <CirclesList />
        </Reveal>
      </div>
    </section>
  )
}

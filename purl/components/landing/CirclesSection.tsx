'use client'
import Link from 'next/link'
import { useLang } from '@/lib/i18n'
import { CIRCLES } from '@/lib/circles'
import { KnitAvatar } from '../Knit'
import { Reveal } from '../Reveal'

export function CirclesList({ compact = false }: { compact?: boolean }) {
  const { L } = useLang()
  return (
    <ul className="divide-y divide-line">
      {CIRCLES.map((c) => (
        <li key={c.slug}>
          <Link href={`/circles#${c.slug}`} className="group flex items-center gap-3 py-3 transition-colors">
            <KnitAvatar seed={c.name} size={compact ? 30 : 32} />
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-semibold text-cream group-hover:text-violet-soft">{c.name}</div>
              <div className="truncate text-[11px] text-mute">
                {compact ? L('Open: needs a captain', '开放中：等待队长') : `${L(c.en, c.zh)} ${L('Opens with the circle contract.', '圈子合约上线后开放。')}`}
              </div>
            </div>
            <span className="num shrink-0 text-[11.5px] text-cream">0 ETH</span>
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
              'Up to 32 members pledge the positions they already own. Pledging moves nothing: the NFT stays in your wallet and the circle ranks only by the ETH and USDG inside it.',
              '最多 32 名成员质押他们已持有的仓位。质押不会转移任何资产：NFT 仍在你的钱包中，圈子只按其中的 ETH 和 USDG 排名。',
            )}
          </p>
          <p className="mt-4 max-w-[400px] text-[13px] leading-[1.6] text-cream/80">
            {L(
              'Circles open when their contract is deployed and audited. Until then they show zero, because zero is what the chain holds.',
              '圈子将在其合约部署并审计后开放。在此之前显示为零，因为链上的数据就是零。',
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

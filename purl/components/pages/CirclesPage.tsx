'use client'
import Link from 'next/link'
import { useLang } from '@/lib/i18n'
import { CIRCLES } from '@/lib/circles'
import { PageHead } from '../PageHead'
import { KnitAvatar, KnitBanner } from '../Knit'
import { Reveal } from '../Reveal'

export function CirclesPage() {
  const { L } = useLang()
  return (
    <div className="wrap">
      <PageHead
        title={L('Circles', '圈子')}
        sub={L('Knit together with up to 32 people. A circle ranks by the ETH and USDG inside its members’ positions, and the NFTs never leave anyone’s wallet.', '最多与 32 人一起编织。圈子按成员仓位中的 ETH 和 USDG 排名，NFT 永远不会离开任何人的钱包。')}
      />
      <div className="mb-4 rounded-xl border border-yarn-orange/30 bg-yarn-orange/[0.06] px-4 py-3 text-[12.5px] text-cream/90">
        <strong className="font-semibold text-yarn-orange">{L('Not live yet.', '尚未上线。')}</strong>{' '}
        {L('The circle contract has not been deployed. Every circle below shows zero members and zero ETH because that is what the chain holds today.', '圈子合约尚未部署。下列每个圈子显示 0 成员和 0 ETH，因为这就是链上目前的真实数据。')}{' '}
        <Link href="/docs/circles" className="underline underline-offset-2">
          {L('How circles will work', '圈子将如何运作')}
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CIRCLES.map((c, i) => (
          <Reveal key={c.slug} delay={i * 60}>
            <article id={c.slug} className="card scroll-mt-28 overflow-hidden">
              <KnitBanner seed={c.name} className="h-20 w-full" />
              <div className="-mt-6 px-4 pb-4">
                <KnitAvatar seed={c.name} size={48} className="ring-4 ring-ink-2" />
                <h2 className="mt-3 text-[16px] font-semibold tracking-[-0.02em]">{c.name}</h2>
                <p className="mt-1 text-[12.5px] text-mute">{L(c.en, c.zh)}</p>
                <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line text-center">
                  {[
                    [L('Members', '成员'), '0 / 32'],
                    [L('Pledged', '已质押'), '0 ETH'],
                    [L('Captain', '队长'), L('Open', '空缺')],
                  ].map(([k, v]) => (
                    <div key={k} className="bg-ink-2 px-2 py-2.5">
                      <dt className="text-[10px] text-mute">{k}</dt>
                      <dd className="num mt-0.5 text-[12.5px]">{v}</dd>
                    </div>
                  ))}
                </dl>
                <Link href="/docs/circles" className="btn-ghost mt-4 w-full justify-center">
                  {L('Read how circles work', '了解圈子如何运作')}
                </Link>
              </div>
            </article>
          </Reveal>
        ))}
        <Reveal delay={CIRCLES.length * 60}>
          <article className="card flex h-full flex-col justify-center rounded-2xl border-dashed p-6">
            <h2 className="text-[16px] font-semibold tracking-[-0.02em]">{L('Get ready to join', '准备加入')}</h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-mute">
              {L('Circles count positions you already own. Build a weave now, and it can be pledged the day circles open.', '圈子统计的是你已持有的仓位。现在就创建一个编织，圈子开放当天即可质押。')}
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

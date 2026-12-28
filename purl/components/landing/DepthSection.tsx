'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useDepth } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { fmtPrice, fmtUsd } from '@/lib/format'
import { DepthGrid } from '../DepthGrid'
import { Segmented } from '../Segmented'
import { Reveal } from '../Reveal'

export function DepthSection() {
  const { L, lang } = useLang()
  const [range, setRange] = useState(6)
  const q = useDepth(range, 40)
  const d = q.data
  const total = d ? d.belowUsd + d.aboveUsd : 0
  const split = total ? (d!.belowUsd / total) * 100 : 50

  return (
    <section className="relative pt-24 sm:pt-28" aria-labelledby="depth-title">
      <div className="wrap-narrow grid gap-8 sm:grid-cols-[1.2fr_1fr] sm:gap-10">
        <Reveal>
          <h2 id="depth-title" className="text-[34px] font-medium leading-[1.02] tracking-[-0.045em] sm:text-[40px]">
            {lang === 'zh' ? (
              <>
                一个池子，
                <br />
                四十个价格档位
              </>
            ) : (
              <>
                One pool,
                <br />
                forty price steps
              </>
            )}
          </h2>
          <p className="mt-4 max-w-[430px] text-[13px] leading-[1.6] text-cream/80">
            {L(
              'This is the live ETH / USDG pool on Robinhood Chain. Each column is a slice of price, and its height is the money resting there. A weave puts your deposit into the slices you choose, in one signature. When price climbs through a slice it sells ETH for USDG. When price falls, it buys back.',
              '这是 Robinhood Chain 上实时的 ETH / USDG 池子。每一列代表一段价格，高度是停留在那里的资金。一次「编织」只需一个签名，就能把你的存款放进你选择的档位。价格向上穿过时卖出 ETH 换成 USDG；价格回落时再买回。',
            )}
          </p>
        </Reveal>
        <Reveal delay={120} className="flex flex-col items-start gap-3 sm:pl-[18%] sm:pt-14">
          <Segmented
            label={L('Range', '范围')}
            size="sm"
            value={range}
            onChange={setRange}
            options={[
              { value: 2, label: '±2%' },
              { value: 6, label: '±6%' },
              { value: 20, label: '±20%' },
            ]}
          />
          <p className="text-[12px] text-cream/80">{L('How far to look on each side of the current price.', '在当前价格两侧观察多远。')}</p>
          <Link href={`/terminal?range=${range}`} className="btn-primary mt-3">
            {L('Build a weave here', '在这里编织')}
          </Link>
        </Reveal>
      </div>

      <div className="relative mx-auto mt-10 max-w-[1240px] px-2 sm:px-6">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(60%_80%_at_50%_100%,rgba(220,222,228,.18),transparent)]" />
        <DepthGrid depth={d} height={300} className="[mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]" />
      </div>

      <div className="wrap-narrow mt-2">
        <div className="flex h-[3px] overflow-hidden rounded-full bg-ink-4">
          <span className="bg-ember transition-[width] duration-700" style={{ width: `${split}%` }} />
          <span className="flex-1 bg-violet" />
        </div>
        <div className="mt-3 grid grid-cols-3 items-start">
          <div>
            <div className="flex items-center gap-1.5 text-[10.5px] text-mute">
              <span className="h-2 w-2 rounded-[2px] bg-ember" /> {L('USDG waiting below', '下方等待的 USDG')}
            </div>
            <div className="num mt-1 text-[18px] sm:text-[20px]">{d ? fmtUsd(d.belowUsd) : '—'}</div>
          </div>
          <div className="text-center">
            <div className="text-[10.5px] text-mute">{L('ETH in USDG now', '当前 ETH 价格 (USDG)')}</div>
            <div className="num mt-1 text-[18px] sm:text-[20px]">{d ? fmtPrice(d.price) : '—'}</div>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 text-[10.5px] text-mute">
              <span className="h-2 w-2 rounded-[2px] bg-violet" /> {L('ETH for sale above', '上方待售的 ETH')}
            </div>
            <div className="num mt-1 text-[18px] sm:text-[20px]">{d ? fmtUsd(d.aboveUsd) : '—'}</div>
          </div>
        </div>
        <p className="mt-6 text-[10.5px] text-mute">
          {L(
            'Read from the pool every minute. Heights use a square-root scale so thin slices stay visible. Point at a column to see what it holds.',
            '每分钟从池子读取一次。高度采用平方根比例，让较薄的档位也能看见。将指针移到某一列即可查看其内容。',
          )}
        </p>
      </div>
    </section>
  )
}

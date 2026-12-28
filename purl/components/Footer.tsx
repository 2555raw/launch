'use client'
import Link from 'next/link'
import { useLang } from '@/lib/i18n'
import { EXPLORER, TOKEN_ADDRESS } from '@/lib/chain'
import { NAV } from './nav'
import { Wordmark } from './Logo'
import { ContractBox } from './ContractBox'
import { AddNetwork } from './AddNetwork'

export const STRIPE = ['#c7a6ff', '#9b5cf0', '#e8862e', '#5b3423', '#b9d84a']

export function Footer() {
  const { L } = useLang()
  return (
    <footer className="relative mt-24 border-t border-line bg-ink">
      <div className="mx-auto grid max-w-[1000px] gap-10 px-5 pb-10 pt-12 sm:grid-cols-[1fr_auto] sm:px-6">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <Wordmark />
            <span className="rounded-full border border-violet/40 bg-violet/10 px-2 py-0.5 font-mono text-[10px] text-violet-soft">Robinhood Chain</span>
          </div>
          <p className="max-w-[340px] text-[12.5px] leading-relaxed text-mute">
            {L(
              'An independent interface for Uniswap v3 liquidity on Robinhood Chain. Not affiliated with Robinhood Markets or Uniswap Labs.',
              '一个面向 Robinhood Chain 上 Uniswap v3 流动性的独立界面。与 Robinhood Markets 及 Uniswap Labs 无关联。',
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <a className="chip" href={EXPLORER} target="_blank" rel="noopener noreferrer">
              <span className="h-1.5 w-1.5 rounded-full bg-yarn-lime" /> Robinhood Explorer
            </a>
            <a className="chip" href="https://www.geckoterminal.com/robinhood/pools" target="_blank" rel="noopener noreferrer">
              GeckoTerminal ↗
            </a>
            <AddNetwork />
            <Link className="chip" href="/docs/contracts">
              {L('Contracts', '合约')}
            </Link>
          </div>
          {TOKEN_ADDRESS && <ContractBox compact />}
          <p className="text-[11px] text-dim">© 2026 PURL · {L('All figures read live; nothing here is investment advice.', '所有数据均实时读取；本站内容不构成投资建议。')}</p>
        </div>
        <nav aria-label={L('Footer', '页脚导航')} className="grid grid-cols-3 gap-x-10 gap-y-2.5 self-start text-[12px]">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-mute transition-colors hover:text-cream">
              {L(n.en, n.zh)}
            </Link>
          ))}
          <Link href="/docs/terms" className="text-mute transition-colors hover:text-cream">
            {L('Terms', '条款')}
          </Link>
          <Link href="/docs/privacy" className="text-mute transition-colors hover:text-cream">
            {L('Privacy', '隐私')}
          </Link>
          <Link href="/docs/risks" className="text-mute transition-colors hover:text-cream">
            {L('Risks', '风险')}
          </Link>
        </nav>
      </div>
      <div className="flex h-2.5" aria-hidden>
        {STRIPE.map((c, i) => (
          <span key={c} style={{ background: c, flex: [1.1, 1.4, 1.8, 2.4, 1.3][i] }} />
        ))}
      </div>
    </footer>
  )
}

'use client'
import Link from 'next/link'
import { useLang } from '@/lib/i18n'
import { Reveal } from '../Reveal'

export function CanCannot() {
  const { L, lang } = useLang()
  const rows = [
    [L('Hold your positions?', '会托管你的仓位吗？'), L("No. Uniswap's position manager mints them straight to your wallet.", '不会。Uniswap 的仓位管理合约会直接把它们铸造到你的钱包。')],
    [L('Charge you?', '会收费吗？'), L('No. Weaves, removals and pool launches carry no PURL fee. You pay gas and the pool’s own swap fee goes to liquidity providers.', '不会。编织、移除和发行池子都不收取 PURL 费用。你只需支付 gas，池子本身的交易手续费归流动性提供者。')],
    [L('Change the rules?', '会更改规则吗？'), L('No. PURL has no contracts of its own. It builds transactions for the Uniswap v3 contracts already on Robinhood Chain, and your wallet signs them.', '不会。PURL 没有自己的合约。它为 Robinhood Chain 上已有的 Uniswap v3 合约构建交易，由你的钱包签名。')],
    [L('Show made-up numbers?', '会显示编造的数字吗？'), L('No. Prices and volume come from GeckoTerminal, depth and positions from the chain. If something cannot be read, you see a dash.', '不会。价格和交易量来自 GeckoTerminal，深度和仓位来自链上。如果无法读取，你会看到一个横线。')],
    [L('Protect you from losses?', '能保护你免受损失吗？'), L('No. Price can leave your range, coins can go to zero, and liquidity positions can end up worth less than holding.', '不能。价格可能离开你的区间，代币可能归零，流动性仓位的价值也可能低于单纯持有。')],
  ]
  return (
    <section className="pt-28 sm:pt-36" aria-labelledby="cc-title">
      <div className="wrap-narrow">
        <Reveal>
          <h2 id="cc-title" className="text-[34px] font-medium tracking-[-0.045em] sm:text-[40px]">
            {lang === 'zh' ? '它能做什么，不能做什么' : 'What it can and cannot do'}
          </h2>
        </Reveal>
        <Reveal delay={80}>
          <dl className="mt-6 border-t border-line">
            {rows.map(([q, a]) => (
              <div key={q} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[250px_1fr] sm:gap-6">
                <dt className="text-[13px] font-semibold text-cream">{q}</dt>
                <dd className="max-w-[540px] text-[12.5px] leading-[1.6] text-cream/80">{a}</dd>
              </div>
            ))}
          </dl>
          <Link href="/docs" className="btn-ghost mt-6">
            {L('Read the docs', '阅读文档')}
          </Link>
        </Reveal>
      </div>
    </section>
  )
}

// Buy the share itself: Ondo's tokenized stocks on BNB Chain, bought with USDT right here and held in your wallet.
import { useState, type ReactNode } from 'react'
import { Avatar, Box, Button, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { gutter, t } from '../theme/tokens'
import { Bt, Lt } from '../theme/styles'
import { PageHero, Panel } from '../components/ui'
import { T, tr } from '../lib/i18n'
import { useWallet } from '../components/WalletProvider'
import { usePerpStats, type PerpMarket } from '../lib/aster'
import { price } from '../lib/perpFormat'
import { SwapDialog } from '../components/SwapDialog'
import { SPOT, SPOT_MISSING, useSpotBalances, useSpotCheck, type SpotToken } from '../lib/spot'

const num = { fontVariantNumeric: 'tabular-nums' } as const
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

function Step({ n, title, children }: { n: number; title: ReactNode; children: ReactNode }) {
  return (
    <Panel sx={{ p: 2.5, display: 'grid', gap: 1, alignContent: 'start' }}>
      <Box sx={{ width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 600, color: t.color.onButton, background: t.color.button }}>{n}</Box>
      <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{title}</Typography>
      <Box sx={{ fontSize: 14, lineHeight: 1.6, color: t.color.textMuted, '& a': { color: t.color.text, fontWeight: 500 } }}>{children}</Box>
    </Panel>
  )
}

type OnSwap = (s: SpotToken, side: 'buy' | 'sell') => void
function Row({ s, bal, ok, onSwap }: { s: SpotToken; bal?: number; ok?: boolean; onSwap: OnSwap }) {
  const mark = usePerpStats().data?.[s.m.symbol]?.mark
  const [copied, setCopied] = useState(false)
  const cell = { ...num, py: 1.4, pr: 2, borderTop: `1px solid ${t.color.border}`, whiteSpace: 'nowrap', textAlign: 'left' } as const
  return (
    <tr>
      <Box component="td" sx={cell}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Avatar src={s.m.logo} alt="" sx={{ width: 30, height: 30, background: '#fff', border: `1px solid ${t.color.border}` }}>{s.m.ticker[0]}</Avatar>
          <Box><Box sx={{ fontWeight: 600, fontSize: 14 }}>{tr(s.m.name, s.m.zh)}</Box><Box sx={{ fontSize: 12, color: t.color.textLabel }}>{s.symbol}</Box></Box>
        </Box>
      </Box>
      <Box component="td" sx={{ ...cell, textAlign: 'right' }}>{mark ? price(mark) : '-'}</Box>
      <Box component="td" sx={{ ...cell, textAlign: 'right', display: { xs: 'none', md: 'table-cell' } }}>{bal == null ? '-' : bal > 0 ? bal.toLocaleString('en-US', { maximumFractionDigits: 4 }) : '0'}</Box>
      <Box component="td" sx={{ ...cell, display: { xs: 'none', lg: 'table-cell' } }}>
        <Box component="button" type="button" title={s.token} onClick={() => { void navigator.clipboard.writeText(s.token); setCopied(true); setTimeout(() => setCopied(false), 1200) }} sx={{ all: 'unset', cursor: 'pointer', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, color: ok === false ? t.color.red : t.color.textMuted }}>{copied ? tr('Copied', '已复制') : short(s.token)}{ok === true ? ' ✓' : ok === false ? ' ✕' : ''}</Box>
      </Box>
      <Box component="td" sx={{ ...cell, pr: 0, textAlign: 'right' }}>
        <Box sx={{ display: 'inline-flex', gap: 0.75 }}>
          <Button onClick={() => onSwap(s, 'buy')} sx={{ ...Bt, height: 32, px: 1.5, fontSize: 13 } as object}><T en="Buy" zh="买入" /></Button>
          <Button onClick={() => onSwap(s, 'sell')} sx={{ ...Lt, height: 32, px: 1.5, fontSize: 13, display: { xs: 'none', sm: 'inline-flex' } } as object}><T en="Sell" zh="卖出" /></Button>
        </Box>
      </Box>
    </tr>
  )
}

// Chinese companies that have no share token yet: the price, a chart, and a plain "soon".
function Soon({ m }: { m: PerpMarket }) {
  const mark = usePerpStats().data?.[m.symbol]?.mark
  const cell = { ...num, py: 1.4, pr: 2, borderTop: `1px solid ${t.color.border}`, whiteSpace: 'nowrap', textAlign: 'left' } as const
  return (
    <tr>
      <Box component="td" sx={cell}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Avatar src={m.logo} alt="" sx={{ width: 30, height: 30, background: '#fff', border: `1px solid ${t.color.border}` }}>{m.ticker[0]}</Avatar>
          <Box><Box sx={{ fontWeight: 600, fontSize: 14 }}>{tr(m.name, m.zh)}</Box><Box sx={{ fontSize: 12, color: t.color.textLabel }}>{m.ticker}</Box></Box>
        </Box>
      </Box>
      <Box component="td" sx={{ ...cell, textAlign: 'right' }}>{mark ? price(mark) : '-'}</Box>
      <Box component="td" sx={{ ...cell, textAlign: 'right', display: { xs: 'none', md: 'table-cell' } }}>-</Box>
      <Box component="td" sx={{ ...cell, display: { xs: 'none', lg: 'table-cell' }, fontSize: 12, color: t.color.textLabel }}><T en="No share token yet" zh="暂无股票代币" /></Box>
      <Box component="td" sx={{ ...cell, pr: 0, textAlign: 'right' }}>
        <Button component={Link} to={`/trade/${m.ticker}`} sx={{ ...Lt, height: 32, px: 1.5, fontSize: 13 } as object}><T en="Chart" zh="走势" /></Button>
      </Box>
    </tr>
  )
}

function Block({ onSwap }: { onSwap: OnSwap }) {
  const { account } = useWallet()
  const bal = useSpotBalances(account?.address).data
  const check = useSpotCheck().data
  const th = { py: 1, pr: 2, fontSize: 12, fontWeight: 500, color: t.color.textLabel, textAlign: 'left' } as const
  return (
    <Panel sx={{ p: { xs: 2, md: 2.5 }, minWidth: 0, scrollMarginTop: 80 }}>
      <span id="cn" />
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mb: 1 }}>
        <Typography component="h2" sx={{ fontSize: 20, fontWeight: 500 }}><T en="Chinese companies" zh="中国公司" /></Typography>
        <Typography sx={{ fontSize: 13, color: t.color.textLabel }}><T en={`${SPOT.length} to buy now · ${SPOT_MISSING.length} coming`} zh={`${SPOT.length} 家可买入 · ${SPOT_MISSING.length} 家即将上线`} /></Typography>
      </Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead><tr>
            <Box component="th" sx={th}><T en="Company" zh="公司" /></Box>
            <Box component="th" sx={{ ...th, textAlign: 'right' }}><T en="Price" zh="参考价" /></Box>
            <Box component="th" sx={{ ...th, textAlign: 'right', display: { xs: 'none', md: 'table-cell' } }}><T en="You hold" zh="持有" /></Box>
            <Box component="th" sx={{ ...th, display: { xs: 'none', lg: 'table-cell' } }}><T en="Contract" zh="合约" /></Box>
            <Box component="th" sx={th} />
          </tr></thead>
          <tbody>
            {SPOT.map((s) => <Row key={s.token} s={s} bal={bal?.[s.token]} ok={check?.[s.token]} onSwap={onSwap} />)}
            {SPOT_MISSING.map((m) => <Soon key={m.symbol} m={m} />)}
          </tbody>
        </Box>
      </Box>
    </Panel>
  )
}

export default function SpotPage() {
  const [open, setOpen] = useState<{ s: SpotToken; side: 'buy' | 'sell' } | null>(null)
  return (
    <Box sx={{ maxWidth: 1400, mx: 'auto', px: gutter, pt: { xs: 4, md: 6 } }}>
      <PageHero title={<T en="Buy Chinese shares" zh="买入中国公司股票" />} lead={<T en="Hold a token that tracks one real share of a Chinese company, in your own wallet on BNB Chain. Issued by Ondo Global Markets and bought with USDT right here." zh="在您自己的 BNB Chain 钱包中持有对应一股中国公司真实股票的代币。由 Ondo Global Markets 发行，直接在这里用 USDT 买入。" />} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0,1fr))' }, gap: 1.5, mt: 4 }}>
        <Step n={1} title={<T en="Bring USDT to BNB Chain" zh="把 USDT 转到 BNB Chain" />}>
          <T en={<>Withdraw USDT from an exchange on the <b>BNB Smart Chain (BEP20)</b> network, or move it from another chain with our <Link to="/bridge">Bridge</Link>. Keep a little BNB for gas; <Link to="/swap">Swap</Link> gets you some.</>} zh={<>从交易所提取 USDT 时选择 <b>BNB Smart Chain (BEP20)</b> 网络，或用本站的<Link to="/bridge">跨链</Link>从其他链转入。留一点 BNB 作为 Gas，可在<Link to="/swap">兑换</Link>中获得。</>} />
        </Step>
        <Step n={2} title={<T en="Buy it here" zh="在这里买入" />}>
          <T en="Press Buy, enter how much USDT to spend and see the live quote. Your wallet approves that amount and signs the swap; it settles on BNB Chain in seconds." zh="点击买入，输入要花费的 USDT，即可看到实时报价。您的钱包授权该金额并签署兑换，几秒内在 BNB Chain 上完成。" />
        </Step>
        <Step n={3} title={<T en="Hold it in your wallet" zh="存放在您的钱包" />}>
          <T en="The token stays in your wallet like any other BEP-20 token, and reinvests dividends. Sell it back to USDT the same way." zh="代币像其他 BEP-20 代币一样留在您的钱包里，分红自动再投资。卖出时同样换回 USDT。" />
        </Step>
      </Box>
      <Box sx={{ mt: 3 }}><Block onSwap={(s, side) => setOpen({ s, side })} /></Box>
      <Typography sx={{ mt: 2.5, fontSize: 12, lineHeight: 1.7, color: t.color.textLabel, maxWidth: 900 }}>
        <T en="Price is the reference mark from Aster; the swap window shows the real quote. ✓ means the contract on BNB Chain reports the expected symbol. Swaps are routed by LI.FI (0.25% fee) across BNB Chain’s DEXs and market makers. Ondo tokens are not available to US persons or in some other countries. Xenetra does not hold your funds or take a fee on these swaps." zh="价格为 Aster 的参考标记价，实际报价以兑换窗口为准。✓ 表示 BNB Chain 上的合约返回了预期的代号。兑换由 LI.FI（0.25% 手续费）在 BNB Chain 的 DEX 和做市商之间路由。Ondo 代币不向美国人士及部分国家提供。先拓不持有您的资金，也不对这些兑换收费。" />
      </Typography>
      {open && <SwapDialog key={`${open.s.token}-${open.side}`} s={open.s} side={open.side} onClose={() => setOpen(null)} />}
    </Box>
  )
}

// $XENETRA: the site's own token, with its contract address, chart and links. Before launch it says so plainly.
import { useState } from 'react'
import { Box, Typography } from '@mui/material'
import { t } from '../theme/tokens'
import { Ct } from '../theme/styles'
import { T, tr } from '../lib/i18n'
import { XLogo } from '../components/icons'
import { XENETRA } from '../lib/xenetraToken'

const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' } as const
const pillSx = { display: 'inline-flex', alignItems: 'center', gap: 0.75, height: 38, px: 1.75, borderRadius: '999px', border: `1px solid ${t.color.border}`, background: t.color.page, color: t.color.text, fontSize: 14, fontWeight: 600, textDecoration: 'none', '&:hover': { background: t.color.hover } } as const

export default function XenetraPage() {
  const [copied, setCopied] = useState(false)
  const ca = XENETRA.ca
  const copy = async () => { if (!ca) return; await navigator.clipboard.writeText(ca); setCopied(true); setTimeout(() => setCopied(false), 1500) }
  const flap = ca ? `https://flap.sh/bnb/${ca}` : 'https://flap.sh'
  return (
    <Box sx={{ maxWidth: 1040, mx: 'auto', px: { xs: 2, md: 4 }, pt: { xs: 4, md: 6 }, pb: 6 }}>
      <Box sx={{ display: 'inline-flex', px: 1.25, py: 0.5, borderRadius: '999px', background: t.color.tile, fontSize: 12, fontWeight: 600, color: t.color.textMuted }}><T en="Token" zh="代币" /></Box>
      <Typography component="h1" sx={{ mt: 1.5, fontSize: { xs: 52, md: 84 }, lineHeight: 1, fontWeight: 600, letterSpacing: '-.05em' }}>${XENETRA.ticker}</Typography>
      <Typography sx={{ mt: 2.5, maxWidth: 820, fontSize: { xs: 16, md: 18 }, lineHeight: 1.55, color: t.color.textSoft }}>
        <T en="The token of Xenetra, launching on Flap on BNB Chain. A private AI chat sealed with post-quantum encryption, with swap, bridge and token launches paired with Chinese stocks." zh="先拓的代币，即将在 BNB Chain 上通过 Flap 发行。私密 AI 对话，以抗量子加密封存；还能兑换、跨链，并发行与中国股票配对的代币。" />
      </Typography>

      <Box sx={{ ...Ct, mt: 4, p: { xs: 2, md: 2.5 }, borderRadius: '16px' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 1 }}>
          <Typography sx={{ fontSize: 13, color: t.color.textMuted }}><T en="Contract address" zh="合约地址" /></Typography>
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, fontSize: 12, color: t.color.textMuted }}><Box component="img" src="/logos/bnb.svg" alt="" sx={{ width: 16, height: 16 }} />BNB Chain</Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, borderRadius: '10px', background: t.color.tile }}>
          <Box sx={{ ...mono, flex: 1, minWidth: 0, fontSize: { xs: 13, md: 15 }, wordBreak: 'break-all', color: ca ? t.color.text : t.color.textLabel }}>{ca || tr('Not launched yet', '尚未发行')}</Box>
          {ca && <Box component="button" type="button" onClick={() => void copy()} sx={{ all: 'unset', cursor: 'pointer', fontSize: 13, fontWeight: 600, px: 1.25, py: 0.5, borderRadius: '8px', background: t.color.page }}>{copied ? tr('Copied', '已复制') : tr('Copy', '复制')}</Box>}
        </Box>
        {!ca && <Typography sx={{ mt: 1, fontSize: 12, color: t.color.textLabel }}><T en="The address will appear here the moment the token is live. Until then, any “$XENETRA” you see elsewhere is not ours." zh="代币上线后地址会立即显示在这里。在此之前，其他地方出现的任何 “$XENETRA” 都不是我们的。" /></Typography>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}>
          <Box component="a" href={flap} target="_blank" rel="noopener noreferrer" sx={pillSx}><Box component="img" src="/logos/flap.png" alt="" sx={{ width: 18, height: 18 }} />Flap ↗</Box>
          {XENETRA.x
            ? <Box component="a" href={XENETRA.x} target="_blank" rel="noopener noreferrer" sx={pillSx}><XLogo />{XENETRA.handle} ↗</Box>
            : <Box sx={{ ...pillSx, color: t.color.textLabel, '&:hover': {} }}>𝕏 <T en="soon" zh="即将开放" /></Box>}
          {ca && <Box component="a" href={`https://bscscan.com/token/${ca}`} target="_blank" rel="noopener noreferrer" sx={pillSx}>BscScan ↗</Box>}
        </Box>
      </Box>

      <Box sx={{ mt: 5, mb: 1.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600 }}><T en="Chart" zh="图表" /></Typography>
        {ca && <Box component="a" href={flap} target="_blank" rel="noopener noreferrer" sx={pillSx}><Box component="img" src="/logos/flap.png" alt="" sx={{ width: 18, height: 18 }} /><T en="Live chart on Flap ↗" zh="在 Flap 查看实时图表 ↗" /></Box>}
      </Box>
      {!ca && (
        <Box sx={{ height: { xs: 260, md: 340 }, borderRadius: '16px', border: `1px dashed ${t.color.borderStrong}`, background: t.color.tile, display: 'grid', placeItems: 'center', textAlign: 'center', p: 3 }}>
          <Box>
            <Typography sx={{ fontSize: 28, fontWeight: 600, letterSpacing: '-.03em' }}>${XENETRA.ticker}</Typography>
            <Typography sx={{ mt: 1, fontSize: 14, color: t.color.textMuted }}><T en="The live chart appears here the moment $XENETRA launches on Flap." zh="$XENETRA 在 Flap 发行后，实时图表将立即显示在这里。" /></Typography>
          </Box>
        </Box>
      )}
      {ca && (
        <Box sx={{ ...Ct, borderRadius: '16px', overflow: 'hidden', height: { xs: 420, md: 520 } }}>
          <Box component="iframe" title={tr('Price chart', '价格图表')} loading="lazy" src={`https://dexscreener.com/bsc/${ca}?embed=1&loadChartSettings=0&trades=0&tabs=0&info=0&chartLeftToolbar=0&chartTheme=light&theme=light`} sx={{ border: 0, width: '100%', height: '100%' }} />
        </Box>
      )}
      {ca && <Typography sx={{ mt: 1, fontSize: 13, color: t.color.textMuted }}><T en="While $XENETRA trades on Flap’s bonding curve, the full live chart and trades are on Flap. This chart fills in as DEX Screener picks up the trades." zh="$XENETRA 在 Flap 联合曲线上交易期间，完整的实时图表和成交记录在 Flap 上。随着 DEX Screener 收录成交，这里的图表会同步显示。" /></Typography>}

      <Box sx={{ mt: 4 }}>
        <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600, mb: 1.5 }}><T en="Before you buy" zh="购买前须知" /></Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1, fontSize: 14, lineHeight: 1.6, color: t.color.textSoft }}>
          <li><T en="Only trust the contract address on this page. Check it character by character before you buy." zh="只信任本页面上的合约地址，购买前请逐字核对。" /></li>
          <li><T en="$XENETRA is a memecoin-style community token. It gives no share of Xenetra, no revenue and no voting rights." zh="$XENETRA 是社区代币，不代表先拓的股份、收入或投票权。" /></li>
          <li><T en="Its price can go to zero. Buy only what you can afford to lose entirely." zh="其价格可能归零。只投入您能承受全部损失的金额。" /></li>
          <li><T en="Xenetra will never DM you, ask for your seed phrase or ask you to send funds to an address." zh="先拓绝不会私信您、索要助记词或要求您向某个地址转账。" /></li>
          <li><T en="Not available where crypto tokens are restricted. Check the rules where you live." zh="在限制加密代币的地区不可用，请查看您所在地的规定。" /></li>
        </Box>
      </Box>
    </Box>
  )
}

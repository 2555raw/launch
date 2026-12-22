// Swap on BNB Chain, or bridge into it, without leaving Xenetra.
import { Box, Typography } from '@mui/material'
import { useLocation } from 'react-router-dom'
import { gutter, t } from '../theme/tokens'
import { PageHero } from '../components/ui'
import { SwapBox } from '../components/SwapBox'
import { SendBox } from '../components/SendBox'
import { T } from '../lib/i18n'

export default function SwapPage() {
  const path = useLocation().pathname
  const bridge = path === '/bridge', send = path === '/send'
  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', px: gutter, pt: { xs: 4, md: 6 }, pb: 6 }}>
      <PageHero
        title={send ? <T en="Send on BNB Chain" zh="在 BNB Chain 发送" /> : bridge ? <T en="Bridge to BNB Chain" zh="跨链到 BNB Chain" /> : <T en="Swap on BNB Chain" zh="在 BNB Chain 兑换" />}
        lead={send ? <T en="Send BNB, stablecoins or share tokens to any address on BNB Chain, straight from your wallet." zh="从您的钱包直接向任何 BNB Chain 地址发送 BNB、稳定币或股票代币。" /> : bridge
          ? <T en="Bring ETH, USDC or USDT from Ethereum, Arbitrum, Base, Optimism or Polygon, and receive USDT, BNB or USDC in the same wallet on BNB Chain." zh="把以太坊、Arbitrum、Base、Optimism 或 Polygon 上的 ETH、USDC 或 USDT 转入，在 BNB Chain 的同一钱包收到 USDT、BNB 或 USDC。" />
          : <T en="Trade BNB, stablecoins and every share token at the best route LI.FI finds across BNB Chain." zh="以 LI.FI 在 BNB Chain 上找到的最佳路线，兑换 BNB、稳定币和所有股票代币。" />} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,480px) minmax(0,1fr)' }, gap: { xs: 3, md: 5 }, alignItems: 'start' }}>
        {send ? <SendBox /> : <SwapBox mode={bridge ? 'bridge' : 'swap'} />}
        <Box sx={{ display: 'grid', gap: 2, fontSize: 14, lineHeight: 1.65, color: t.color.textSoft, maxWidth: 460 }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, color: t.color.text }}><T en="How it works" zh="如何运作" /></Typography>
          {send ? <>
            <p style={{ margin: 0 }}><T en="Xenetra builds one plain transfer and your wallet signs it. No contract of ours sits in between and nothing is charged; you pay only BNB Chain gas." zh="先拓只构建一笔普通转账，由您的钱包签名。中间没有我们的合约，也不收费；您只需支付 BNB Chain 的 Gas。" /></p>
            <p style={{ margin: 0 }}><T en="Before you sign you see the full address again. Transfers cannot be reversed, so send to an exchange only if its deposit address is on BNB Smart Chain (BEP20)." zh="签名前会再次显示完整地址。转账无法撤回；向交易所发送时，请确认其充值地址是 BNB Smart Chain (BEP20)。" /></p>
          </> : bridge ? <>
            <p style={{ margin: 0 }}><T en="Your wallet switches to the chain you bridge from and sends one transaction there. A bridge picked by LI.FI delivers the funds to the same address on BNB Chain, usually within a few minutes." zh="您的钱包会切换到源链并在那里发送一笔交易。由 LI.FI 选择的跨链桥会把资金送到 BNB Chain 上的同一地址，通常几分钟内到账。" /></p>
            <p style={{ margin: 0 }}><T en="You pay gas on the source chain. Keep a little BNB on BNB Chain too, or receive some BNB, so you can trade once it arrives." zh="您需在源链支付 Gas。也请在 BNB Chain 上留一点 BNB，或直接收取 BNB，以便到账后交易。" /></p>
          </> : <>
            <p style={{ margin: 0 }}><T en="LI.FI compares PancakeSwap, other DEXs and market makers and returns one transaction. Before your wallet signs, Xenetra checks it goes to LI.FI’s contract with exactly the tokens and amount you chose." zh="LI.FI 比较 PancakeSwap、其他 DEX 和做市商，返回一笔交易。在您的钱包签名前，先拓会核对交易发往 LI.FI 合约，且代币和金额与您选择的完全一致。" /></p>
            <p style={{ margin: 0 }}><T en="Your wallet approves only the amount you swap. LI.FI charges 0.25%; Xenetra adds nothing." zh="您的钱包只授权兑换的金额。LI.FI 收取 0.25%；先拓不额外收费。" /></p>
          </>}
          <p style={{ margin: 0, fontSize: 12, color: t.color.textLabel }}><T en="Share tokens are issued by Ondo Global Markets (names ending in “on”) and bStocks (names ending in “B”). They are not offered to US persons or in some other countries." zh="股票代币由 Ondo Global Markets（以“on”结尾）和 bStocks（以“B”结尾）发行，不向美国人士及部分其他国家提供。" /></p>
        </Box>
      </Box>
    </Box>
  )
}

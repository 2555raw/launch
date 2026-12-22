// Swap on BNB Chain, or bridge into it, without leaving Xenetra.
import { Box } from '@mui/material'
import { useLocation } from 'react-router-dom'
import { PageHero } from '../components/ui'
import { SwapBox } from '../components/SwapBox'
import { SendBox } from '../components/SendBox'
import { T } from '../lib/i18n'

export default function SwapPage() {
  const path = useLocation().pathname
  const bridge = path === '/bridge', send = path === '/send'
  return (
    <Box sx={{ maxWidth: 1040, mx: 'auto', px: { xs: 2, md: 4 }, pt: { xs: 4, md: 6 }, pb: 6 }}>
      <PageHero
        title={send ? <T en="Send on BNB Chain" zh="在 BNB Chain 发送" /> : bridge ? <T en="Bridge to BNB Chain" zh="跨链到 BNB Chain" /> : <T en="Swap on BNB Chain" zh="在 BNB Chain 兑换" />}
        lead={send ? <T en="Send BNB, stablecoins or share tokens to any address on BNB Chain, straight from your wallet." zh="从您的钱包直接向任何 BNB Chain 地址发送 BNB、稳定币或股票代币。" /> : bridge
          ? <T en="Bring ETH, USDC or USDT from Ethereum, Arbitrum, Base, Optimism or Polygon, and receive USDT, BNB or USDC in the same wallet on BNB Chain." zh="把以太坊、Arbitrum、Base、Optimism 或 Polygon 上的 ETH、USDC 或 USDT 转入，在 BNB Chain 的同一钱包收到 USDT、BNB 或 USDC。" />
          : <T en="Trade BNB, stablecoins and every share token at the best route LI.FI finds across BNB Chain." zh="以 LI.FI 在 BNB Chain 上找到的最佳路线，兑换 BNB、稳定币和所有股票代币。" />} />
      {send ? <SendBox /> : <SwapBox mode={bridge ? 'bridge' : 'swap'} />}
    </Box>
  )
}

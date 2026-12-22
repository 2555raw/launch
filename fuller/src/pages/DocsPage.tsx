import { useEffect } from 'react'
import { Box } from '@mui/material'
import { Link, useLocation } from 'react-router-dom'
import { t } from '../theme/tokens'
import { Page, PageHero } from '../components/ui'
import { Li, P, Sec } from '../components/Doc'
import { T, tr } from '../lib/i18n'
import { ASTER_USDT, ASTER_VAULT } from '../lib/aster'
import { FLAP_PORTAL } from '../lib/launchpad'
import { LIFI_DIAMOND } from '../lib/swap'

const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13, wordBreak: 'break-all' } as const

export default function DocsPage() {
  const { hash } = useLocation()
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView() }, [hash])
  const fees: [string, string, string, string][] = [
    ['Long / short', '做多 / 做空', 'Aster’s trading fee, shown in the order panel, plus funding while a position is open', 'Aster 的交易手续费（在下单面板显示），持仓期间另有资金费率'],
    ['Buy / sell shares', '买卖股票代币', 'LI.FI 0.25% plus the market spread; the swap window shows the total', 'LI.FI 0.25% 加市场价差；兑换窗口会显示总成本'],
    ['Launch a token', '发行代币', 'BNB Chain gas and your optional first buy', 'BNB Chain Gas 费及可选的首次买入'],
    ['Xenetra', '先拓', 'Nothing', '无'],
  ]
  const contracts: [string, string, string][] = [
    ['Aster vault', 'Aster 金库', ASTER_VAULT], ['Flap portal', 'Flap 发行合约', FLAP_PORTAL], ['LI.FI diamond', 'LI.FI 合约', LIFI_DIAMOND], ['USDT (BEP-20)', 'USDT (BEP-20)', ASTER_USDT],
  ]
  return (
    <Page>
      <PageHero title={<T en="Docs" zh="文档" />} lead={<T en="Step by step: what you need, and how to trade, buy shares and launch on Xenetra." zh="分步说明：需要准备什么，以及如何在先拓上交易、买股票和发行代币。" />} />
      <Sec id="start" title={<T en="Before you start" zh="开始之前" />}>
        <ol>
          <Li en="A wallet that works with BNB Chain, such as MetaMask, Trust Wallet, Binance Wallet, OKX Wallet or Rabby." zh="一个支持 BNB Chain 的钱包，例如 MetaMask、Trust Wallet、币安钱包、OKX 钱包或 Rabby。" />
          <Li en="A little BNB for gas, usually well under $1 per transaction." zh="少量 BNB 作为 Gas，通常每笔交易远低于 1 美元。" />
          <Li en="USDT on BNB Chain (BEP-20). When withdrawing from an exchange, pick the BNB Smart Chain network." zh="BNB Chain 上的 USDT（BEP-20）。从交易所提现时请选择 BNB Smart Chain 网络。" />
        </ol>
      </Sec>
      <Sec id="trade" title={<T en="Long and short" zh="做多与做空" />}>
        <ol>
          <Li en={<>Open <Link to="/markets">Markets</Link> and pick a company.</>} zh={<>打开<Link to="/markets">市场</Link>并选择一家公司。</>} />
          <Li en="Press Enable trading and sign once (free). Then sign a second free message to link your post-quantum key." zh="点击启用交易并签名一次（免费）。然后再签署一条免费消息，关联您的抗量子密钥。" />
          <Li en="Deposit USDT into your own Aster account: approve, then deposit." zh="将 USDT 存入您自己的 Aster 账户：先授权，再存入。" />
          <Li en="Choose Long or Short, the margin and the leverage, and confirm. The order fills at once within 1% of the mark price." zh="选择做多或做空、保证金和杠杆，然后确认。订单会在标记价格 1% 范围内立即成交。" />
          <Li en="Close from Positions. Each fill gets a post-quantum receipt under Certificates." zh="在持仓中平仓。每次成交都会在证书中生成抗量子收据。" />
        </ol>
      </Sec>
      <Sec id="shares" title={<T en="Buy shares" zh="买股票代币" />}>
        <ol>
          <Li en={<>Open <Link to="/shares">Buy shares</Link> and press Buy next to a company.</>} zh={<>打开<Link to="/shares">买股票</Link>，点击公司旁的买入。</>} />
          <Li en="Enter how much USDT to spend. The quote shows the shares you get, the minimum after 1% slippage and the total cost." zh="输入要花费的 USDT。报价会显示您获得的数量、1% 滑点后的最少数量以及总成本。" />
          <Li en="Approve exactly that amount, then confirm the swap. The tokens arrive in your wallet within seconds." zh="授权该金额，然后确认兑换。代币会在几秒内到达您的钱包。" />
          <Li en="To sell, press Sell and swap back to USDT the same way." zh="卖出时点击卖出，以同样方式换回 USDT。" />
        </ol>
      </Sec>
      <Sec id="launch" title={<T en="Launch a token" zh="发行代币" />}>
        <ol>
          <Li en={<>Open <Link to="/launch">Launch</Link> and fill in the name, ticker, image and links.</>} zh={<>打开<Link to="/launch">发行</Link>，填写名称、代号、图片和链接。</>} />
          <Li en="Optionally add a first buy in BNB, then sign the one transaction." zh="可选择以 BNB 首次买入，然后签署这一笔交易。" />
          <Li en="Download the post-quantum certificate and share the token page, which shows the contract address and chart." zh="下载抗量子证书，并分享代币页面，页面会显示合约地址和图表。" />
        </ol>
      </Sec>
      <Sec id="certificates" title={<T en="Check a certificate" zh="验证证书" />}>
        <P en={<>Paste or upload a launch certificate or a trade receipt in <Link to="/launch#verify">Check a certificate</Link>. It checks the ML-DSA-65 signature and the wallet link, in your browser.</>} zh={<>在<Link to="/launch#verify">验证证书</Link>中粘贴或上传发行证书或交易收据。它会在您的浏览器中验证 ML-DSA-65 签名和钱包关联。</>} />
      </Sec>
      <Sec id="fees" title={<T en="Fees" zh="费用" />}>
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 15, '& td': { py: 1.25, pr: 2, borderTop: `1px solid ${t.color.border}`, verticalAlign: 'top', color: t.color.textSoft }, '& td:first-of-type': { fontWeight: 600, color: t.color.text, whiteSpace: 'nowrap' } }}>
          <tbody>{fees.map(([en, zh, den, dzh]) => <tr key={en}><td>{tr(en, zh)}</td><td>{tr(den, dzh)}</td></tr>)}</tbody>
        </Box>
      </Sec>
      <Sec id="contracts" title={<T en="Contracts" zh="合约" />}>
        <P en="Xenetra deploys no contracts. Your wallet sends transactions only to these, to USDT and to the share tokens listed on Buy shares." zh="先拓不部署合约。您的钱包只会向以下合约、USDT 以及买股票页面列出的股票代币发送交易。" />
        {contracts.map(([en, zh, a]) => (
          <Box key={a} sx={{ py: 1.25, borderTop: `1px solid ${t.color.border}` }}>
            <Box sx={{ fontSize: 15, fontWeight: 600 }}>{tr(en, zh)}</Box>
            <Box component="a" href={`https://bscscan.com/address/${a}`} target="_blank" rel="noopener noreferrer" sx={{ ...mono, color: t.color.textSoft }}>{a}</Box>
          </Box>
        ))}
      </Sec>
      <Sec id="help" title={<T en="Something went wrong" zh="遇到问题" />}>
        <ul>
          <Li en="A transaction failed: nothing moved except gas. Try again, or with a smaller amount." zh="交易失败：除了 Gas 之外资金没有移动。请重试，或使用更小的金额。" />
          <Li en="No quote for a share: the market may be closed or thin right now. Try again later." zh="股票代币没有报价：市场可能已休市或流动性不足。请稍后再试。" />
          <Li en="Lost your browser data: revoke the old trading key from any trade page and enable trading again." zh="浏览器数据丢失：在任意交易页面撤销旧的交易密钥，然后重新启用交易。" />
          <Li en="Withdrawing from Aster: use asterdex.com with the same wallet." zh="从 Aster 提现：使用同一钱包访问 asterdex.com。" />
        </ul>
      </Sec>
    </Page>
  )
}

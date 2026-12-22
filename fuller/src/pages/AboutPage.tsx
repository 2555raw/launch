import { useEffect, type ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import { useLocation } from 'react-router-dom'
import { t } from '../theme/tokens'
import { Page, PageHero } from '../components/ui'
import { T, tr } from '../lib/i18n'
import { ASTER_USDT, ASTER_VAULT } from '../lib/aster'
import { FLAP_PORTAL } from '../lib/launchpad'

const Sec = ({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) => (
  <Box component="section" id={id} sx={{ scrollMarginTop: 80, py: 4, borderTop: `1px solid ${t.color.border}`, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '260px minmax(0,680px)' }, gap: { xs: 1.5, md: 4 }, '& p': { fontSize: 16, lineHeight: 1.65, m: 0, mb: 1.75, color: t.color.textSoft } }}>
    <Typography component="h2" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: '-.03em' }}>{title}</Typography><Box>{children}</Box>
  </Box>
)
const P = ({ en, zh }: { en: ReactNode; zh: ReactNode }) => <p><T en={en} zh={zh} /></p>

export default function AboutPage() {
  const { hash } = useLocation()
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView() }, [hash])
  return (
    <Page>
      <PageHero title={<T en="How Fuller works" zh="富乐如何运作" />} lead={<T en="Two tools on BNB Chain. Your wallet signs, and your money never passes through Fuller." zh="BNB Chain 上的两个工具。由您的钱包签名，资金从不经过富乐。" />} />
      <Sec id="trade" title={<T en="Long and short" zh="做多与做空" />}>
        <P en="Each market is a perpetual contract that follows a company’s share price, traded on Aster’s order book. A long gains when the price rises and a short gains when it falls. It is not a share: no ownership, votes or dividends." zh="每个市场都是跟踪公司股价的永续合约，在 Aster 订单簿上交易。价格上涨时做多获利，下跌时做空获利。它不是股票：不含所有权、投票权或股息。" />
        <P en="You sign once, for free, to let a key made in your browser place orders for 30 days. The key cannot withdraw, is stored encrypted on your device, and can be revoked from any trade page. You then deposit USDT to your own account in Aster’s vault." zh="您只需免费签名一次，允许在浏览器中生成的密钥在 30 天内下单。该密钥无法提现，加密存储在您的设备上，可随时在交易页面撤销。然后将 USDT 存入您在 Aster 金库中的账户。" />
        <P en="Orders fill at once within 1% of the mark price, and whatever cannot fill is cancelled. To withdraw, use asterdex.com with the same wallet." zh="订单在标记价格 1% 范围内立即成交，未成交部分自动取消。提现请使用同一钱包前往 asterdex.com。" />
        <P en="Every long, short or close that fills also gets a post-quantum receipt: your browser keeps one ML-DSA-65 key (NIST FIPS 204) per wallet, your wallet links it with a second free signature, and each receipt is signed with it. Anyone can check a receipt on the launch page. It proves who recorded the trade and that it was not changed; the order itself still uses Aster’s and BNB Chain’s usual signatures." zh="每笔成交的开多、开空或平仓都会获得抗量子收据：浏览器为每个钱包保存一把 ML-DSA-65 密钥（NIST FIPS 204），钱包用第二次免费签名绑定它，每张收据都由它签名。任何人都可以在发行页面验证收据。它证明交易记录人身份且记录未被更改；订单本身仍使用 Aster 和 BNB Chain 的常规签名。" />
      </Sec>
      <Sec id="shares" title={<T en="Buying the share itself" zh="直接买入股票代币" />}>
        <P en="Buy shares lists Ondo Global Markets tokens on BNB Chain. Each tracks one share of the company and reinvests its dividends, and you hold it in your own wallet. You buy and sell them right on Fuller: LI.FI finds the best route across BNB Chain’s DEXs and market makers, and before your wallet signs, Fuller checks the transaction goes to LI.FI’s contract with exactly the tokens and amount you chose. Your wallet approves only that amount. LI.FI charges 0.25%; Fuller adds nothing and never holds the tokens. The addresses come from Ondo’s published list and are checked onchain. Ondo tokens are not offered to US persons or in some other countries." zh="买股票页面列出 BNB Chain 上的 Ondo Global Markets 代币。每个代币对应公司的一股并自动再投资分红，存放在您自己的钱包中。您可以直接在富乐上买卖：LI.FI 在 BNB Chain 的 DEX 和做市商之间寻找最佳路线；在您的钱包签名前，富乐会核对交易是否发往 LI.FI 的合约，且代币和金额与您选择的完全一致。钱包只授权该金额。LI.FI 收取 0.25%；富乐不额外收费，也从不持有代币。地址来自 Ondo 公布的列表，并在链上核对。Ondo 代币不向美国人士及部分其他国家提供。" />
      </Sec>
      <Sec id="launch" title={<T en="Launchpad" zh="发行平台" />}>
        <P en="Flap’s contract creates your token and opens trading against BNB in one transaction, with no buy or sell tax." zh="Flap 合约在一笔交易中创建代币并开放与 BNB 的交易，无买卖税。" />
        <P en="Your browser also signs the token’s address, creator and terms with ML-DSA-65 (NIST FIPS 204), and puts the hash of the signing key in the token’s metadata. The certificate proves which token is the original. It does not make the token or its transfers quantum-proof." zh="浏览器还会用 ML-DSA-65（NIST FIPS 204）对代币地址、创建者和条款签名，并将签名密钥的哈希写入代币元数据。证书可证明哪个代币是原版，但不会让代币或转账具备抗量子能力。" />
      </Sec>
      <Sec id="contracts" title={<T en="Contracts" zh="合约" />}>
        <P en="Fuller deploys no contracts of its own. Your wallet only sends transactions to these, on BNB Chain. The Aster and Flap contracts can be upgraded by their teams." zh="富乐没有部署自己的合约。您的钱包只会向以下 BNB Chain 合约发送交易。Aster 与 Flap 的合约可由其团队升级。" />
        {([[tr('Aster vault (deposits)', 'Aster 金库（存款）'), ASTER_VAULT], [tr('Flap portal (launches)', 'Flap 发行合约'), FLAP_PORTAL], ['USDT (BEP-20)', ASTER_USDT]] as const).map(([n, a]) => (
          <Box key={a} sx={{ py: 1.25, borderTop: `1px solid ${t.color.border}` }}><Typography sx={{ fontSize: 15, fontWeight: 600 }}>{n}</Typography><Box component="a" href={`https://bscscan.com/address/${a}`} target="_blank" rel="noopener noreferrer" sx={{ color: t.color.textSoft, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13, overflowWrap: 'anywhere' }}>{a}</Box></Box>
        ))}
      </Sec>
      <Sec id="risks" title={<T en="Risks" zh="风险" />}>
        <P en="With leverage, a small move against you can cost all the margin in a position. Some of these markets trade thinly, and prices can jump when stock exchanges open. Most newly launched tokens lose their value." zh="使用杠杆时，小幅不利波动就可能损失仓位的全部保证金。部分市场交易清淡，股市开盘时价格可能跳空。大多数新发行的代币会失去价值。" />
        <P en="Aster and Flap are independent services that can fail, pause or be attacked. Stock derivatives are restricted in some places: check the rules where you live. Nothing here is investment advice." zh="Aster 与 Flap 是独立服务，可能出现故障、暂停或遭受攻击。部分地区限制股票衍生品，请了解当地规定。本站内容不构成投资建议。" />
      </Sec>
      <Sec id="privacy" title={<T en="Privacy" zh="隐私" />}>
        <P en="Fuller has no accounts and no analytics. Your browser talks directly to Aster, Flap, IPFS gateways, DEX Screener (token charts) and public BNB Chain nodes, which can see your IP address and, where needed, your wallet address. The trading key, your post-quantum key and your receipts stay in this browser, the keys encrypted; clearing site data removes them, so download receipts you want to keep. The name, image, links and creator address of a token you launch are published for good." zh="富乐没有账户系统，也不使用分析工具。您的浏览器直接连接 Aster、Flap、IPFS 网关、DEX Screener（代币图表）和公共 BNB Chain 节点，它们可以看到您的 IP 地址，必要时还有钱包地址。交易密钥、抗量子密钥和收据只保存在本浏览器中，密钥经过加密；清除网站数据会删除它们，请下载需要保留的收据。您发行的代币名称、图片、链接和创建者地址将永久公开。" />
      </Sec>
    </Page>
  )
}

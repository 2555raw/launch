import { useEffect } from 'react'
import { Box, Typography } from '@mui/material'
import { Link, useLocation } from 'react-router-dom'
import { t } from '../theme/tokens'
import { Page, PageHero } from '../components/ui'
import { P, Sec } from '../components/Doc'
import { T, tr } from '../lib/i18n'
import { ASTER_USDT, ASTER_VAULT } from '../lib/aster'
import { FLAP_PORTAL } from '../lib/launchpad'
import { LIFI_DIAMOND } from '../lib/swap'

export default function AboutPage() {
  const { hash } = useLocation()
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView() }, [hash])
  return (
    <Page>
      <PageHero title={<T en="How Xenetra works" zh="先拓如何运作" />} lead={<T en="A private AI chat, and a wallet for BNB Chain. Your wallet signs, and your money never passes through Xenetra." zh="私密 AI 对话，加上 BNB Chain 钱包工具。由您的钱包签名，资金从不经过先拓。" />} />
      <Sec id="shares" title={<T en="Buying the share itself" zh="直接买入股票代币" />}>
        <P en="Buy shares lists Ondo Global Markets tokens on BNB Chain. Each tracks one share of the company and reinvests its dividends, and you hold it in your own wallet. You buy and sell them right on Xenetra: LI.FI finds the best route across BNB Chain’s DEXs and market makers, and before your wallet signs, Xenetra checks the transaction goes to LI.FI’s contract with exactly the tokens and amount you chose. Your wallet approves only that amount. LI.FI charges 0.25%; Xenetra adds nothing and never holds the tokens. The addresses come from Ondo’s published list and are checked onchain. Ondo tokens are not offered to US persons or in some other countries." zh="买股票页面列出 BNB Chain 上的 Ondo Global Markets 代币。每个代币对应公司的一股并自动再投资分红，存放在您自己的钱包中。您可以直接在先拓上买卖：LI.FI 在 BNB Chain 的 DEX 和做市商之间寻找最佳路线；在您的钱包签名前，先拓会核对交易是否发往 LI.FI 的合约，且代币和金额与您选择的完全一致。钱包只授权该金额。LI.FI 收取 0.25%；先拓不额外收费，也从不持有代币。地址来自 Ondo 公布的列表，并在链上核对。Ondo 代币不向美国人士及部分其他国家提供。" />
      </Sec>
      <Sec id="launch" title={<T en="Launchpad" zh="发行平台" />}>
        <P en="Flap’s contract creates your token and opens trading in one transaction, against a Chinese stock token (Alibaba, Tencent, PDD, Bilibili, MiniMax or Zhipu), BNB, USDT or USDC, with no buy or sell tax." zh="Flap 合约在一笔交易中创建代币并开放交易，可与中国股票代币（阿里巴巴、腾讯、拼多多、哔哩哔哩、MiniMax 或智谱）、BNB、USDT 或 USDC 配对，无买卖税。" />
        <P en="Your browser also signs the token’s address, creator and terms with ML-DSA-65 (NIST FIPS 204), and puts the hash of the signing key in the token’s metadata. The certificate proves which token is the original. It does not make the token or its transfers quantum-proof." zh="浏览器还会用 ML-DSA-65（NIST FIPS 204）对代币地址、创建者和条款签名，并将签名密钥的哈希写入代币元数据。证书可证明哪个代币是原版，但不会让代币或转账具备抗量子能力。" />
      </Sec>
      <Sec id="contracts" title={<T en="Contracts" zh="合约" />}>
        <P en="Xenetra deploys no contracts of its own. Besides the share tokens and USDT it approves, your wallet only sends transactions to these, on BNB Chain. The Aster, Flap and LI.FI contracts can be upgraded by their teams." zh="先拓没有部署自己的合约。除了授权股票代币和 USDT 之外，您的钱包只会向以下 BNB Chain 合约发送交易。Aster、Flap 与 LI.FI 的合约可由其团队升级。" />
        {([[tr('Aster vault (deposits)', 'Aster 金库（存款）'), ASTER_VAULT], [tr('Flap portal (launches)', 'Flap 发行合约'), FLAP_PORTAL], [tr('LI.FI diamond (share swaps)', 'LI.FI 合约（股票代币兑换）'), LIFI_DIAMOND], ['USDT (BEP-20)', ASTER_USDT]] as const).map(([n, a]) => (
          <Box key={a} sx={{ py: 1.25, borderTop: `1px solid ${t.color.border}` }}><Typography sx={{ fontSize: 15, fontWeight: 600 }}>{n}</Typography><Box component="a" href={`https://bscscan.com/address/${a}`} target="_blank" rel="noopener noreferrer" sx={{ color: t.color.textSoft, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13, overflowWrap: 'anywhere' }}>{a}</Box></Box>
        ))}
      </Sec>
      <Sec id="risks" title={<T en="Risks" zh="风险" />}>
        <P en="With leverage, a small move against you can cost all the margin in a position. Some of these markets trade thinly, and prices can jump when stock exchanges open. Most newly launched tokens lose their value." zh="使用杠杆时，小幅不利波动就可能损失仓位的全部保证金。部分市场交易清淡，股市开盘时价格可能跳空。大多数新发行的代币会失去价值。" />
        <P en={<>The full rules are in the <Link to="/terms">Terms</Link>, and what your browser shares is in the <Link to="/privacy">Privacy</Link> page.</>} zh={<>完整规则见<Link to="/terms">条款</Link>，浏览器共享哪些信息见<Link to="/privacy">隐私</Link>页面。</>} />
        <P en="Aster and Flap are independent services that can fail, pause or be attacked. Stock derivatives are restricted in some places: check the rules where you live. Nothing here is investment advice." zh="Aster 与 Flap 是独立服务，可能出现故障、暂停或遭受攻击。部分地区限制股票衍生品，请了解当地规定。本站内容不构成投资建议。" />
      </Sec>
    </Page>
  )
}

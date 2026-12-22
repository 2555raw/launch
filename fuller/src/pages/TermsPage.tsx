import { Link } from 'react-router-dom'
import { Page, PageHero } from '../components/ui'
import { Li, P, Sec, UPDATED } from '../components/Doc'
import { T } from '../lib/i18n'

export default function TermsPage() {
  return (
    <Page>
      <PageHero title={<T en="Terms of use" zh="使用条款" />} lead={<T en={`By using Xenetra you agree to these terms. Last updated ${UPDATED.en}.`} zh={`使用先拓即表示您同意以下条款。最后更新：${UPDATED.zh}。`} />} />
      <Sec id="what" title={<T en="1. What Xenetra is" zh="1. 先拓是什么" />}>
        <P en="Xenetra is a website, an interface. It helps your own wallet talk to services on BNB Chain: Aster for long and short positions, Flap for launching tokens, and LI.FI for swapping into Ondo Global Markets share tokens." zh="先拓是一个网站，一个界面。它帮助您自己的钱包与 BNB Chain 上的服务交互：Aster 用于做多和做空，Flap 用于发行代币，LI.FI 用于兑换 Ondo Global Markets 股票代币。" />
        <P en="Xenetra never holds your funds or your wallet’s keys, deploys no contracts and charges no fee. Every transaction is one you sign yourself." zh="先拓从不持有您的资金或钱包密钥，不部署合约，也不收取任何费用。每一笔交易都由您亲自签署。" />
      </Sec>
      <Sec id="eligibility" title={<T en="2. Who may use it" zh="2. 谁可以使用" />}>
        <ul>
          <Li en="You must be an adult and allowed to use these services where you live." zh="您必须已成年，并且在您所在地被允许使用这些服务。" />
          <Li en="Stock derivatives and tokenized shares are restricted in many countries. Ondo tokens are not offered to US persons or in some other countries. Checking the rules that apply to you is your responsibility." zh="股票衍生品和股票代币在许多国家受到限制。Ondo 代币不向美国人士及部分其他国家提供。确认适用于您的规则是您自己的责任。" />
          <Li en="Do not use Xenetra if you are subject to sanctions or acting for someone who is." zh="如果您受到制裁或代表受制裁者行事，请勿使用先拓。" />
        </ul>
      </Sec>
      <Sec id="advice" title={<T en="3. Not advice" zh="3. 非投资建议" />}>
        <P en="Nothing on Xenetra is investment, legal or tax advice. Prices, charts and figures can be late or wrong. Decide for yourself, and only with money you can afford to lose." zh="先拓上的任何内容都不构成投资、法律或税务建议。价格、图表和数据可能延迟或有误。请自行判断，并且只使用您能承受损失的资金。" />
      </Sec>
      <Sec id="risks" title={<T en="4. Risks you accept" zh="4. 您承担的风险" />}>
        <ul>
          <Li en="Leverage: a small move against you can cost all the margin of a position." zh="杠杆：小幅不利波动就可能损失仓位的全部保证金。" />
          <Li en="Markets can be thin, gap when exchanges open, or pause." zh="市场可能流动性不足、在交易所开盘时跳空，或暂停交易。" />
          <Li en="Smart contracts, bridges, oracles and wallets can fail or be attacked." zh="智能合约、跨链桥、预言机和钱包都可能出故障或遭到攻击。" />
          <Li en="Most newly launched tokens lose most or all of their value. A post-quantum certificate proves which token is the original; it says nothing about its value." zh="大多数新发行的代币会损失大部分或全部价值。抗量子证书只证明哪个代币是原版，与其价值无关。" />
          <Li en="Transactions on a blockchain are final. Xenetra cannot reverse, cancel or refund them." zh="区块链上的交易是最终的。先拓无法撤销、取消或退款。" />
        </ul>
      </Sec>
      <Sec id="keys" title={<T en="5. Your wallet and keys" zh="5. 您的钱包与密钥" />}>
        <P en="You are responsible for your wallet, its recovery phrase and the devices you use. The trading key and post-quantum key are kept in your browser; if they are lost, revoke the trading key from any trade page and make new ones. Xenetra cannot recover them." zh="您需要对您的钱包、助记词以及所用设备负责。交易密钥和抗量子密钥保存在您的浏览器中；如果丢失，请在任意交易页面撤销交易密钥并重新生成。先拓无法恢复它们。" />
      </Sec>
      <Sec id="launches" title={<T en="6. Tokens you launch" zh="6. 您发行的代币" />}>
        <P en="You are responsible for any token you launch and what you say about it. Do not launch tokens that pretend to be another person, company or project, that deceive buyers, or that break the law. Xenetra may stop showing any token on its pages." zh="您需要对您发行的任何代币以及您对它的描述负责。请勿发行冒充他人、公司或项目、欺骗买家或违法的代币。先拓可以停止在其页面上展示任何代币。" />
      </Sec>
      <Sec id="third" title={<T en="7. Other services" zh="7. 第三方服务" />}>
        <P en="Aster, Flap, LI.FI, Ondo, PancakeSwap, DEX Screener and your wallet are independent of Xenetra and have their own terms, fees and rules, which apply when you use them through Xenetra." zh="Aster、Flap、LI.FI、Ondo、PancakeSwap、DEX Screener 和您的钱包都独立于先拓，各有自己的条款、费用和规则；您通过先拓使用它们时，这些规则同样适用。" />
      </Sec>
      <Sec id="liability" title={<T en="8. No warranty" zh="8. 免责声明" />}>
        <P en="Xenetra is provided as it is, without any warranty. As far as the law allows, Xenetra and the people behind it are not liable for losses from using it, from the services it connects to, or from it being unavailable." zh="先拓按现状提供，不作任何保证。在法律允许的范围内，先拓及其背后的人员不对因使用本网站、其连接的服务或网站不可用而造成的损失承担责任。" />
      </Sec>
      <Sec id="changes" title={<T en="9. Changes" zh="9. 条款变更" />}>
        <P en={<>These terms can change; the date at the top shows the latest version. Using Xenetra after a change means you accept it. How your data is handled is in the <Link to="/privacy">Privacy</Link> page.</>} zh={<>本条款可能会变更，页面顶部的日期为最新版本。变更后继续使用先拓即表示您接受变更。数据处理方式见<Link to="/privacy">隐私</Link>页面。</>} />
      </Sec>
    </Page>
  )
}

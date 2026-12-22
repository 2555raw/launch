import { Link } from 'react-router-dom'
import { Page, PageHero } from '../components/ui'
import { Li, P, Sec, UPDATED } from '../components/Doc'
import { T } from '../lib/i18n'

export default function PrivacyPage() {
  return (
    <Page>
      <PageHero title={<T en="Privacy" zh="隐私" />} lead={<T en={`Xenetra has no accounts, no tracking and no database. Last updated ${UPDATED.en}.`} zh={`先拓没有账户、没有追踪、也没有数据库。最后更新：${UPDATED.zh}。`} />} />
      <Sec id="short" title={<T en="In short" zh="简要说明" />}>
        <ul>
          <Li en="No sign-up, no email, no cookies for tracking and no analytics." zh="无需注册、无需邮箱，不使用追踪 Cookie，也不使用分析工具。" />
          <Li en="Xenetra’s server sends you the website and runs the AI chat. It keeps no copy of your chats and no profile of you." zh="先拓的服务器负责发送网站并运行 AI 对话。它不保留您的对话副本，也不建立您的档案。" />
          <Li en="What you do onchain is public, as on any blockchain." zh="与任何区块链一样，您在链上的操作是公开的。" />
        </ul>
      </Sec>
      <Sec id="browser" title={<T en="Kept in your browser" zh="保存在您浏览器中的数据" />}>
        <P en="These stay on your device, in this browser only. Clearing the site’s data removes them, so download any receipt or certificate you want to keep." zh="以下数据只保存在本设备的本浏览器中。清除网站数据会删除它们，请下载需要保留的收据或证书。" />
        <ul>
          <Li en="Your language and which wallet you last connected." zh="您的语言以及上次连接的钱包。" />
          <Li en="The trading key that places your Aster orders, encrypted. It cannot withdraw." zh="用于下 Aster 订单的交易密钥（已加密），无法提现。" />
          <Li en="Your post-quantum (ML-DSA-65) key, encrypted, and the receipts and launch certificates it signed." zh="您的抗量子（ML-DSA-65）密钥（已加密），以及它签署的收据和发行证书。" />
          <Li en="The list of tokens you launched from this browser." zh="您在本浏览器中发行的代币列表。" />
          <Li en="Your AI chats, not encrypted on the device: anyone who can use this browser can read them. Delete them one by one or all at once in the chat’s settings." zh="您的 AI 对话，在设备上未加密：能使用此浏览器的人都能读取。可逐条删除，或在对话设置中一次全部删除。" />
        </ul>
      </Sec>
      <Sec id="chat" title={<T en="The AI chat" zh="AI 对话" />}>
        <P en="Your message is sealed in your browser and opened only in our server’s memory, which passes it to OpenRouter, a service that routes it to a Claude model run by Amazon or Google. They see the text of the message and the chat so far, not your IP address or wallet. We ask for zero data retention on each of these messages, so by their policies the text is not stored after the answer or used for training, except content flagged as child abuse material, which they may keep and report. OpenRouter keeps usage figures such as message length and time. Our server counts messages per IP address, in memory, to limit abuse." zh="消息在您的浏览器中封存，只在我们服务器的内存中打开，然后交给 OpenRouter，由其转发至亚马逊或谷歌运行的 Claude 模型。它们能看到消息内容和此前的对话，但看不到您的 IP 地址或钱包。我们对每条消息都要求零数据保留：按其政策，回答后不存储内容，也不用于训练；被标记为儿童虐待的内容除外，可能会被保留并上报。OpenRouter 会保留消息长度、时间等用量数据。为防止滥用，我们的服务器会在内存中按 IP 地址统计消息数量。" />
        <P en="That is the Xenetra model, the one selected at the start. If you pick Claude, ChatGPT, Gemini or Grok, OpenRouter sends the text to Anthropic, OpenAI, Google or xAI, or to a cloud that runs their model. We only allow providers that say they do not train on it, but they may keep it for a time under their own policies. Changing model starts a new chat, so earlier messages are not passed on. If you turn on Double-check, a second Claude model reads your last question and the answer, also with zero data retention." zh="以上适用于默认选中的 Xenetra 模型。若您选择 Claude、ChatGPT、Gemini 或 Grok，OpenRouter 会将文本发送给 Anthropic、OpenAI、Google 或 xAI，或运行其模型的云服务商。我们只允许声明不将其用于训练的服务商，但它们可能按各自政策保留一段时间。切换模型会开始新对话，因此先前的消息不会被转交。若开启复核，另一个 Claude 模型会读取您的上一个问题和回答，同样要求零数据保留。" />
        <P en="Do not paste seed phrases, private keys or anything you would not share with a service provider." zh="请勿粘贴助记词、私钥，或任何您不愿与服务商分享的内容。" />
      </Sec>
      <Sec id="services" title={<T en="Who your browser talks to" zh="您的浏览器会连接哪些服务" />}>
        <P en="For everything except the AI chat there is no Xenetra server in the middle: your browser connects to these services directly. Each can see your IP address, and the ones marked below also see your wallet address. Their own privacy policies apply." zh="除 AI 对话外，中间没有先拓的服务器：您的浏览器直接连接以下服务。每个服务都能看到您的 IP 地址，标注的服务还会看到您的钱包地址。适用其各自的隐私政策。" />
        <ul>
          <Li en={<><b>Aster</b>: prices, live trades, and your account, orders and positions (wallet address).</>} zh={<><b>Aster</b>：价格、实时成交，以及您的账户、订单和持仓（钱包地址）。</>} />
          <Li en={<><b>BNB Chain public nodes</b> (publicnode.com, bnbchain.org): balances and transactions (wallet address).</>} zh={<><b>BNB Chain 公共节点</b>（publicnode.com、bnbchain.org）：余额与交易（钱包地址）。</>} />
          <Li en={<><b>LI.FI</b>: quotes for buying and selling share tokens, including the amount (wallet address when you swap).</>} zh={<><b>LI.FI</b>：股票代币买卖报价，包括金额（兑换时包含钱包地址）。</>} />
          <Li en={<><b>Flap and IPFS gateways</b>: the name, image and links of tokens you launch or view.</>} zh={<><b>Flap 与 IPFS 网关</b>：您发行或查看的代币名称、图片和链接。</>} />
          <Li en={<><b>DEX Screener</b>: the chart on token pages.</>} zh={<><b>DEX Screener</b>：代币页面上的图表。</>} />
          <Li en={<><b>Railway</b>: hosts the website and keeps ordinary request logs.</>} zh={<><b>Railway</b>：托管网站，并保留常规访问日志。</>} />
          <Li en={<><b>Your wallet</b>: everything you sign or send goes through it, under its own policy.</>} zh={<><b>您的钱包</b>：您签署或发送的一切都经过钱包，适用其自身政策。</>} />
        </ul>
      </Sec>
      <Sec id="onchain" title={<T en="Public onchain" zh="链上公开信息" />}>
        <P en="Transactions on BNB Chain, your wallet address, your Aster deposits and the name, image, links and creator of a token you launch are public and permanent. Xenetra cannot remove them." zh="BNB Chain 上的交易、您的钱包地址、您在 Aster 的存款，以及您发行代币的名称、图片、链接和创建者都是公开且永久的。先拓无法删除它们。" />
        <P en={<>See also the <Link to="/terms">Terms</Link>.</>} zh={<>另请参阅<Link to="/terms">条款</Link>。</>} />
      </Sec>
    </Page>
  )
}

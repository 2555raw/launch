// Documentation, English and Simplified Chinese side by side. Sections carry ids for the
// "On this page" list; links point at real pages of the site or at the chain explorer.
import type { ReactNode } from 'react'
import Link from 'next/link'
import { AddNetwork } from '@/components/AddNetwork'

const CIRCLES_ENV = /^0x[0-9a-fA-F]{40}$/.test(process.env.NEXT_PUBLIC_CIRCLES_ADDRESS ?? '') ? (process.env.NEXT_PUBLIC_CIRCLES_ADDRESS as `0x${string}`) : null
import { ETH_USDG_POOL, EXPLORER, FACTORY, MULTICALL3, POSITION_MANAGER, USDG, WETH, CHAIN_ID, RPC_URL } from './chain'

type T = { en: string; zh: string }
type Section = { id: string; title: T; en: ReactNode; zh: ReactNode }
export type Doc = { slug: string; group: T; title: T; desc: T; sections: Section[] }

const A = ({ a }: { a: string }) => (
  <a href={`${EXPLORER}/address/${a}`} target="_blank" rel="noopener noreferrer">
    <code>{a}</code>
  </a>
)

const G = {
  start: { en: 'Quick start', zh: '快速开始' },
  core: { en: 'Core', zh: '核心功能' },
  eco: { en: 'Together', zh: '协作' },
  dev: { en: 'Developer reference', zh: '开发者参考' },
  legal: { en: 'Legal terms', zh: '法律条款' },
}

export const DOCS: Doc[] = [
  {
    slug: '',
    group: G.start,
    title: { en: 'Welcome to PURL', zh: '欢迎使用 PURL' },
    desc: { en: 'What PURL is, the four things it does and where to start.', zh: 'PURL 是什么、它能做的四件事，以及从哪里开始。' },
    sections: [
      {
        id: 'what',
        title: { en: 'What PURL is', zh: 'PURL 是什么' },
        en: (
          <>
            <p>PURL is an interface for Uniswap v3 liquidity on Robinhood Chain. It reads the chain, builds transactions for contracts that are already deployed there, and hands them to your wallet to sign. It has no contracts, no token and no custody of its own.</p>
            <p>The name comes from knitting: a purl is one of the two basic stitches. A <strong>weave</strong> is PURL’s word for one deposit spread across many neighbouring price steps, so that as price moves it fills stitch by stitch.</p>
          </>
        ),
        zh: (
          <>
            <p>PURL 是一个面向 Robinhood Chain 上 Uniswap v3 流动性的界面。它读取链上数据，为链上已部署的合约构建交易，并交给你的钱包签名。它没有自己的合约、代币，也不托管任何资产。</p>
            <p>名字来自编织：purl（反针）是两种基本针法之一。<strong>编织（weave）</strong>是 PURL 的术语，指把一笔存款分布到多个相邻的价格档位，价格移动时会一针一针地成交。</p>
          </>
        ),
      },
      {
        id: 'four',
        title: { en: 'Four things it does', zh: '它能做的四件事' },
        en: (
          <ul>
            <li><Link href="/dashboard">Dashboard</Link> and <Link href="/markets">Markets</Link>: every listed coin and stock token on the chain, live.</li>
            <li><Link href="/terminal">Terminal</Link>: build a weave and sign it in one transaction.</li>
            <li><Link href="/positions">Positions</Link>: see, collect and remove the position NFTs in your wallet.</li>
            <li><Link href="/launch">Launch</Link>: open a new pool for any token, then weave its first liquidity.</li>
          </ul>
        ),
        zh: (
          <ul>
            <li><Link href="/dashboard">仪表盘</Link>和<Link href="/markets">市场</Link>：链上所有已收录代币和股票代币，实时更新。</li>
            <li><Link href="/terminal">终端</Link>：创建编织，并在一笔交易中签名。</li>
            <li><Link href="/positions">仓位</Link>：查看、领取和移除你钱包中的仓位 NFT。</li>
            <li><Link href="/launch">发行</Link>：为任何代币开设新池子，然后编织它的第一笔流动性。</li>
          </ul>
        ),
      },
      {
        id: 'start',
        title: { en: 'Where to start', zh: '从哪里开始' },
        en: (
          <ul>
            <li>Read <Link href="/docs/status">Current status</Link> first, then confirm the addresses in <Link href="/docs/contracts">Contracts</Link>.</li>
            <li>To understand a weave before you sign one, read <Link href="/docs/weaves">How a weave works</Link>.</li>
            <li>For where every number comes from, read <Link href="/docs/data">Data sources</Link>. For what can go wrong, read <Link href="/docs/risks">Risks</Link>.</li>
          </ul>
        ),
        zh: (
          <ul>
            <li>先阅读<Link href="/docs/status">当前状态</Link>，然后在<Link href="/docs/contracts">合约</Link>中确认地址。</li>
            <li>签署编织前想先理解它，请阅读<Link href="/docs/weaves">编织如何运作</Link>。</li>
            <li>每个数字的来源请看<Link href="/docs/data">数据来源</Link>。可能出现的问题请看<Link href="/docs/risks">风险</Link>。</li>
          </ul>
        ),
      },
      {
        id: 'summary',
        title: { en: 'Plain summary', zh: '简明总结' },
        en: <p>PURL shows you the chain as it is and builds Uniswap v3 transactions you sign yourself. Your positions live in your wallet as NFTs and work without PURL. Nothing here has had an outside audit, prices can move against you, and a liquidity position can end up worth less than simply holding.</p>,
        zh: <p>PURL 如实向你展示链上数据，并构建由你自己签名的 Uniswap v3 交易。你的仓位以 NFT 形式存在于你的钱包中，离开 PURL 也能正常运作。本站未经过外部审计，价格可能对你不利，流动性仓位的价值也可能低于单纯持有。</p>,
      },
    ],
  },
  {
    slug: 'status',
    group: G.start,
    title: { en: 'Current status', zh: '当前状态' },
    desc: { en: 'What is live, what is not, and the network details.', zh: '哪些已上线、哪些尚未上线，以及网络信息。' },
    sections: [
      {
        id: 'live',
        title: { en: 'Live now', zh: '已上线' },
        en: <ul><li>Dashboard, markets, depth map and statistics, read live.</li><li>Weaves in any Uniswap v3 pool on the chain.</li><li>Collecting fees and removing positions.</li><li>Launching new Uniswap v3 pools.</li></ul>,
        zh: <ul><li>仪表盘、市场、深度图和统计，实时读取。</li><li>在链上任何 Uniswap v3 池子中编织。</li><li>领取手续费和移除仓位。</li><li>发行新的 Uniswap v3 池子。</li></ul>,
      },
      {
        id: 'notyet',
        title: { en: 'Not live yet', zh: '尚未上线' },
        en: <ul><li><Link href="/docs/circles">Circles</Link>: they open once the PURL Circles contract is deployed from the circle board. Until then every circle shows zero.</li><li>A PURL token: none exists. Any token claiming to be PURL’s is not.</li></ul>,
        zh: <ul><li><Link href="/docs/circles">圈子</Link>：在圈子看板部署 PURL Circles 合约后开放。在此之前每个圈子都显示为零。</li><li>PURL 代币：目前不存在。任何自称是 PURL 的代币都不是。</li></ul>,
      },
      {
        id: 'network',
        title: { en: 'Network', zh: '网络' },
        en: (
          <>
          <table>
            <tbody>
              <tr><td>Name</td><td>Robinhood Chain</td></tr>
              <tr><td>Chain ID</td><td><code>{CHAIN_ID}</code></td></tr>
              <tr><td>RPC</td><td><code>{RPC_URL}</code></td></tr>
              <tr><td>Explorer</td><td><a href={EXPLORER} target="_blank" rel="noopener noreferrer">{EXPLORER.replace('https://', '')}</a></td></tr>
              <tr><td>Gas token</td><td>ETH</td></tr>
            </tbody>
          </table>
          <p><AddNetwork /></p>
          </>
        ),
        zh: (
          <>
          <table>
            <tbody>
              <tr><td>名称</td><td>Robinhood Chain</td></tr>
              <tr><td>链 ID</td><td><code>{CHAIN_ID}</code></td></tr>
              <tr><td>RPC</td><td><code>{RPC_URL}</code></td></tr>
              <tr><td>浏览器</td><td><a href={EXPLORER} target="_blank" rel="noopener noreferrer">{EXPLORER.replace('https://', '')}</a></td></tr>
              <tr><td>Gas 代币</td><td>ETH</td></tr>
            </tbody>
          </table>
          <p><AddNetwork /></p>
          </>
        ),
      },
    ],
  },
  {
    slug: 'weaves',
    group: G.core,
    title: { en: 'How a weave works', zh: '编织如何运作' },
    desc: { en: 'One deposit, many price steps, one signature.', zh: '一笔存款，多个价格档位，一个签名。' },
    sections: [
      {
        id: 'idea',
        title: { en: 'The idea', zh: '基本思路' },
        en: <p>A Uniswap v3 position holds liquidity between two prices. A weave lays several of them side by side, each one a narrow step, so that your deposit is spread exactly where you want it. When price climbs through a step above it, that step turns its ETH into USDG. When price falls through a step below it, that step turns USDG into ETH. Each step earns the pool’s swap fee while price is inside it.</p>,
        zh: <p>一个 Uniswap v3 仓位在两个价格之间持有流动性。编织把多个这样的仓位并排放置，每个都是一个窄档位，让你的存款精确分布在你想要的地方。价格向上穿过上方的档位时，该档位把 ETH 换成 USDG；价格向下穿过下方的档位时，把 USDG 换成 ETH。价格处于档位内时，该档位会赚取池子的交易手续费。</p>,
      },
      {
        id: 'sides',
        title: { en: 'Selling and buying', zh: '卖出与买入' },
        en: <ul><li><strong>Sell as it rises</strong>: you deposit the base token (for example ETH). Steps sit above the current price.</li><li><strong>Buy as it falls</strong>: you deposit the quote token (for example USDG). Steps sit below the current price.</li></ul>,
        zh: <ul><li><strong>上涨时卖出</strong>：你存入基础代币（例如 ETH），档位位于当前价格上方。</li><li><strong>下跌时买入</strong>：你存入计价代币（例如 USDG），档位位于当前价格下方。</li></ul>,
      },
      {
        id: 'settings',
        title: { en: 'Settings', zh: '设置项' },
        en: <ul><li><strong>Steps</strong>: 2 to 40. More steps means finer fills and a bigger transaction.</li><li><strong>Reach</strong>: how far from the price the last step ends, in percent.</li><li><strong>Gap</strong>: an empty stretch between the price and the first step.</li><li><strong>Shape</strong>: even, heavier near the price, or heavier far out.</li></ul>,
        zh: <ul><li><strong>档位数</strong>：2 到 40。档位越多，成交越精细，交易也越大。</li><li><strong>覆盖范围</strong>：最后一个档位距离价格多远（百分比）。</li><li><strong>间隔</strong>：价格与第一个档位之间的空白区间。</li><li><strong>形状</strong>：均匀、靠近价格更多，或远离价格更多。</li></ul>,
      },
      {
        id: 'signing',
        title: { en: 'What you sign', zh: '你签署的内容' },
        en: <p>One call to the Uniswap v3 position manager’s <code>multicall</code>, containing one <code>mint</code> per step with you as the recipient. Paying with ETH wraps it inside the same call and refunds anything unused. Paying with a token first asks you to approve exactly the amount you deposit. Because every step is out of range when minted, it takes only one token; if price moves into a step before the transaction lands, the whole call reverts and only gas is spent.</p>,
        zh: <p>一次对 Uniswap v3 仓位管理合约 <code>multicall</code> 的调用，每个档位包含一个以你为接收者的 <code>mint</code>。使用 ETH 支付时会在同一调用中自动包装，并退还未使用的部分。使用代币支付时，会先请你授权恰好等于存入金额的额度。由于每个档位在铸造时都处于区间外，只需要一种代币；如果在交易上链前价格进入某个档位，整个调用会回滚，只消耗 gas。</p>,
      },
    ],
  },
  {
    slug: 'positions',
    group: G.core,
    title: { en: 'Positions', zh: '仓位' },
    desc: { en: 'Reading, collecting and removing position NFTs.', zh: '读取、领取和移除仓位 NFT。' },
    sections: [
      {
        id: 'read',
        title: { en: 'What is read', zh: '读取的内容' },
        en: <p>The positions page lists every position NFT your address owns on the Uniswap v3 position manager, up to 200. Amounts are computed from each position’s liquidity and the pool’s current price. Uncollected fees come from a simulated <code>collect</code>, which returns exactly what a real one would pay out right now.</p>,
        zh: <p>仓位页面列出你的地址在 Uniswap v3 仓位管理合约上拥有的所有仓位 NFT（最多 200 个）。数量根据每个仓位的流动性和池子当前价格计算。未领取手续费来自一次模拟的 <code>collect</code>，返回的正是此刻真实领取会得到的金额。</p>,
      },
      {
        id: 'actions',
        title: { en: 'Collect and remove', zh: '领取与移除' },
        en: <ul><li><strong>Collect</strong> sends the position’s fees to your wallet and leaves the liquidity where it is.</li><li><strong>Remove</strong> withdraws all liquidity and fees in one transaction, accepting no less than 99% of what the position holds at the moment you click. ETH comes back as WETH.</li></ul>,
        zh: <ul><li><strong>领取</strong>把仓位的手续费发送到你的钱包，流动性保持不变。</li><li><strong>移除</strong>在一笔交易中取回全部流动性和手续费，接受不低于点击时仓位持有量 99% 的结果。ETH 以 WETH 形式返还。</li></ul>,
      },
    ],
  },
  {
    slug: 'depth',
    group: G.core,
    title: { en: 'Depth map', zh: '深度图' },
    desc: { en: 'How pool depth is measured and drawn.', zh: '池子深度如何测量和绘制。' },
    sections: [
      {
        id: 'how',
        title: { en: 'How it is measured', zh: '如何测量' },
        en: <p>Every minute the server reads the pool’s tick bitmap around the current price, then the net liquidity of each initialised tick. Walking from the current price outward gives the liquidity active in every stretch, which is turned into token amounts and dollars for each slice. The <Link href={`/map?pool=${ETH_USDG_POOL}`}>landing page chart</Link> is the ETH / USDG 0.01% pool, the deepest on the chain.</p>,
        zh: <p>服务器每分钟读取池子在当前价格附近的 tick 位图，以及每个已初始化 tick 的净流动性。从当前价格向外推算，得到每一段的活跃流动性，再换算成每个价格段的代币数量和美元价值。<Link href={`/map?pool=${ETH_USDG_POOL}`}>首页图表</Link>使用的是链上最深的 ETH / USDG 0.01% 池子。</p>,
      },
      {
        id: 'scale',
        title: { en: 'Scale', zh: '比例' },
        en: <p>Heights and beam lengths follow the square root of each slice’s value so thin slices stay visible next to thick ones. Point at a column to read its exact amounts.</p>,
        zh: <p>柱高和光束长度按每段价值的平方根计算，让薄的档位在厚的档位旁也能看见。将指针移到某一列即可读取精确数量。</p>,
      },
    ],
  },
  {
    slug: 'circles',
    group: G.eco,
    title: { en: 'Circles', zh: '圈子' },
    desc: { en: 'Ranking together by what is already in your wallets.', zh: '按钱包中已有的资产一起排名。' },
    sections: [
      {
        id: 'design',
        title: { en: 'The design', zh: '设计' },
        en: <p>A circle is a group of up to 32 wallets on Robinhood Chain. Joining calls <code>join(circle)</code> on the PURL Circles contract, which only records your address: it holds no tokens and no NFTs. A wallet is in one circle at a time, the first to join is captain, and if the captain leaves the role passes to the next member. A circle’s weight is the value inside its members’ own Uniswap v3 positions, read live from the chain.</p>,
        zh: <p>圈子是 Robinhood Chain 上最多 32 个钱包组成的团体。加入即调用 PURL Circles 合约的 <code>join(circle)</code>，它只记录你的地址：不托管任何代币或 NFT。一个钱包同一时间只能在一个圈子里，第一个加入的是队长，队长离开后由下一位成员接任。圈子的权重是其成员自有 Uniswap v3 仓位中的价值，从链上实时读取。</p>,
      },
      {
        id: 'when',
        title: { en: 'Deploying', zh: '部署' },
        en: <p>The contract source is in <code>contracts/PurlCircles.sol</code> in the PURL repository. Anyone can deploy it from the <Link href="/circles">circle board</Link> with a wallet on Robinhood Chain; it costs only gas. Its address is then set as <code>NEXT_PUBLIC_CIRCLES_ADDRESS</code> so every visitor reads the same circles. It has not had an outside audit.</p>,
        zh: <p>合约源码位于 PURL 仓库的 <code>contracts/PurlCircles.sol</code>。任何人都可以在<Link href="/circles">圈子看板</Link>用 Robinhood Chain 上的钱包部署它，只需支付 gas。部署后把地址设置为 <code>NEXT_PUBLIC_CIRCLES_ADDRESS</code>，所有访客就会读取同一组圈子。该合约尚未经过外部审计。</p>,
      },
    ],
  },
  {
    slug: 'launch',
    group: G.eco,
    title: { en: 'Launching a pool', zh: '发行池子' },
    desc: { en: 'Create and price a new Uniswap v3 pool.', zh: '创建并定价一个新的 Uniswap v3 池子。' },
    sections: [
      {
        id: 'steps',
        title: { en: 'Steps', zh: '步骤' },
        en: <ol><li>Paste the token’s address; PURL reads its symbol and decimals from the chain.</li><li>Choose USDG or ETH as the pair and a fee tier: 0.01%, 0.05%, 0.3% or 1%.</li><li>Set the opening price and sign <code>createAndInitializePoolIfNecessary</code>.</li><li>Open the terminal on the new pool and weave the token above the opening price.</li></ol>,
        zh: <ol><li>粘贴代币地址；PURL 会从链上读取其代码和小数位。</li><li>选择 USDG 或 ETH 作为配对，以及费率：0.01%、0.05%、0.3% 或 1%。</li><li>设定开盘价格，并签署 <code>createAndInitializePoolIfNecessary</code>。</li><li>在终端中打开新池子，在开盘价格之上编织该代币。</li></ol>,
      },
      {
        id: 'tiers',
        title: { en: 'Choosing a fee tier', zh: '选择费率' },
        en: <p>Stable or very liquid pairs usually trade at 0.01% or 0.05%. Most tokens use 0.3%. New or thin tokens often use 1%, which pays liquidity more for the risk it takes.</p>,
        zh: <p>稳定或流动性很好的交易对通常使用 0.01% 或 0.05%。大多数代币使用 0.3%。新代币或流动性较薄的代币常用 1%，为承担的风险支付更多回报。</p>,
      },
    ],
  },
  {
    slug: 'contracts',
    group: G.dev,
    title: { en: 'Contracts', zh: '合约' },
    desc: { en: 'Every address PURL talks to.', zh: 'PURL 交互的所有地址。' },
    sections: [
      {
        id: 'list',
        title: { en: 'Addresses on Robinhood Chain', zh: 'Robinhood Chain 上的地址' },
        en: (
          <table>
            <thead><tr><th>Contract</th><th>Address</th></tr></thead>
            <tbody>
              <tr><td>Uniswap v3 factory</td><td><A a={FACTORY} /></td></tr>
              <tr><td>Uniswap v3 position manager</td><td><A a={POSITION_MANAGER} /></td></tr>
              <tr><td>WETH</td><td><A a={WETH.address} /></td></tr>
              <tr><td>USDG</td><td><A a={USDG.address} /></td></tr>
              <tr><td>ETH / USDG 0.01% pool</td><td><A a={ETH_USDG_POOL} /></td></tr>
              <tr><td>Multicall3</td><td><A a={MULTICALL3} /></td></tr>
              {CIRCLES_ENV && <tr><td>PURL Circles</td><td><A a={CIRCLES_ENV} /></td></tr>}
            </tbody>
          </table>
        ),
        zh: (
          <table>
            <thead><tr><th>合约</th><th>地址</th></tr></thead>
            <tbody>
              <tr><td>Uniswap v3 工厂</td><td><A a={FACTORY} /></td></tr>
              <tr><td>Uniswap v3 仓位管理</td><td><A a={POSITION_MANAGER} /></td></tr>
              <tr><td>WETH</td><td><A a={WETH.address} /></td></tr>
              <tr><td>USDG</td><td><A a={USDG.address} /></td></tr>
              <tr><td>ETH / USDG 0.01% 池子</td><td><A a={ETH_USDG_POOL} /></td></tr>
              <tr><td>Multicall3</td><td><A a={MULTICALL3} /></td></tr>
              {CIRCLES_ENV && <tr><td>PURL Circles</td><td><A a={CIRCLES_ENV} /></td></tr>}
            </tbody>
          </table>
        ),
      },
      {
        id: 'calls',
        title: { en: 'Calls PURL builds', zh: 'PURL 构建的调用' },
        en: <ul><li><code>join(circle)</code> and <code>leave()</code> on PURL Circles.</li><li><code>approve(positionManager, amount)</code> on the token you deposit, for the exact amount.</li><li><code>multicall([mint…, refundETH])</code> for a weave.</li><li><code>multicall([decreaseLiquidity, collect])</code> to remove, <code>collect</code> alone to take fees.</li><li><code>createAndInitializePoolIfNecessary</code> to launch.</li></ul>,
        zh: <ul><li>PURL Circles 上的 <code>join(circle)</code> 和 <code>leave()</code>。</li><li>对你存入的代币调用 <code>approve(positionManager, amount)</code>，额度恰好等于存入金额。</li><li>编织使用 <code>multicall([mint…, refundETH])</code>。</li><li>移除使用 <code>multicall([decreaseLiquidity, collect])</code>，仅领取手续费使用 <code>collect</code>。</li><li>发行使用 <code>createAndInitializePoolIfNecessary</code>。</li></ul>,
      },
    ],
  },
  {
    slug: 'data',
    group: G.dev,
    title: { en: 'Data sources', zh: '数据来源' },
    desc: { en: 'Where every number on the site comes from.', zh: '网站上每个数字的来源。' },
    sections: [
      {
        id: 'sources',
        title: { en: 'Sources', zh: '来源' },
        en: <table><thead><tr><th>Figure</th><th>Source</th><th>Refresh</th></tr></thead><tbody><tr><td>Prices, changes, volume, pool liquidity</td><td>GeckoTerminal, the 100 most traded pools on the chain</td><td>90 s</td></tr><tr><td>Pool depth</td><td>The pool contract’s ticks</td><td>60 s</td></tr><tr><td>Blocks, gas</td><td>Robinhood Chain RPC</td><td>6 s</td></tr><tr><td>Positions, balances</td><td>Robinhood Chain RPC, from your browser</td><td>20–30 s</td></tr></tbody></table>,
        zh: <table><thead><tr><th>数据</th><th>来源</th><th>刷新</th></tr></thead><tbody><tr><td>价格、涨跌、交易量、池子流动性</td><td>GeckoTerminal，链上交易最多的 100 个池子</td><td>90 秒</td></tr><tr><td>池子深度</td><td>池子合约的 tick</td><td>60 秒</td></tr><tr><td>区块、gas</td><td>Robinhood Chain RPC</td><td>6 秒</td></tr><tr><td>仓位、余额</td><td>Robinhood Chain RPC，从你的浏览器读取</td><td>20–30 秒</td></tr></tbody></table>,
      },
      {
        id: 'rules',
        title: { en: 'Rules', zh: '规则' },
        en: <ul><li>Pools with fewer than 10 traders a day and under $50K of liquidity are left out.</li><li>A coin’s price and change come from its deepest pool; volume and liquidity add up all its pools.</li><li>Fees are volume times the pool’s named fee tier.</li><li>Sparklines join the prices 24 h, 6 h, 1 h and 5 min ago with now, back-solved from GeckoTerminal’s change figures.</li><li>Stock tokens show their company’s logo; GeckoTerminal gives them all the same generic icon.</li></ul>,
        zh: <ul><li>每日交易者少于 10 人且流动性低于 5 万美元的池子不计入。</li><li>代币的价格和涨跌来自其最深的池子；交易量和流动性为所有池子之和。</li><li>手续费 = 交易量 × 池子标注的费率。</li><li>走势线连接 24 小时、6 小时、1 小时、5 分钟前与现在的价格，由 GeckoTerminal 的涨跌数据反推。</li><li>股票代币显示其公司 Logo；GeckoTerminal 给它们的都是同一个通用图标。</li></ul>,
      },
    ],
  },
  {
    slug: 'risks',
    group: G.legal,
    title: { en: 'Risks and disclaimer', zh: '风险与免责声明' },
    desc: { en: 'What can go wrong.', zh: '可能出现的问题。' },
    sections: [
      {
        id: 'risks',
        title: { en: 'Risks', zh: '风险' },
        en: <ul><li><strong>Price risk.</strong> A weave sells what rises and buys what falls. If price keeps going, you end up holding the side that lost value.</li><li><strong>Out of range.</strong> A step earns nothing while price is outside it.</li><li><strong>Token risk.</strong> Any token can go to zero; anyone can launch a pool for anything.</li><li><strong>Contract risk.</strong> Uniswap v3 is widely used, but this deployment and this interface have had no outside audit.</li><li><strong>Data risk.</strong> Third-party data can be late or wrong. Always check what your wallet asks you to sign.</li></ul>,
        zh: <ul><li><strong>价格风险。</strong>编织在上涨时卖出、下跌时买入。如果价格持续单边运动，你最终会持有贬值的一方。</li><li><strong>区间外风险。</strong>价格不在档位内时，该档位不产生收益。</li><li><strong>代币风险。</strong>任何代币都可能归零；任何人都可以为任何代币发行池子。</li><li><strong>合约风险。</strong>Uniswap v3 被广泛使用，但此部署和本界面均未经过外部审计。</li><li><strong>数据风险。</strong>第三方数据可能延迟或出错。请始终核对钱包要求你签名的内容。</li></ul>,
      },
      {
        id: 'disclaimer',
        title: { en: 'Disclaimer', zh: '免责声明' },
        en: <p>Nothing on this site is investment, tax or legal advice. PURL is independent and is not affiliated with, endorsed by or sponsored by Robinhood Markets, Uniswap Labs or any company whose stock token appears here. Company names and logos belong to their owners and are shown only to identify the token.</p>,
        zh: <p>本站任何内容均不构成投资、税务或法律建议。PURL 是独立项目，与 Robinhood Markets、Uniswap Labs 或任何在此出现股票代币的公司均无关联，也未获得其认可或赞助。公司名称和 Logo 归其所有者所有，仅用于识别代币。</p>,
      },
    ],
  },
  {
    slug: 'terms',
    group: G.legal,
    title: { en: 'Terms of use', zh: '使用条款' },
    desc: { en: 'The terms for using this interface.', zh: '使用本界面的条款。' },
    sections: [
      {
        id: 'terms',
        title: { en: 'Terms', zh: '条款' },
        en: <ol><li>PURL is provided as is, without warranty of any kind.</li><li>You are responsible for every transaction you sign and for complying with the laws where you live.</li><li>PURL never holds your funds and cannot reverse, cancel or recover a transaction.</li><li>Do not use PURL if using it is unlawful for you.</li><li>These terms can change; the date at the bottom of this page shows the latest version.</li></ol>,
        zh: <ol><li>PURL 按现状提供，不附带任何形式的保证。</li><li>你需对自己签署的每一笔交易负责，并遵守你所在地的法律。</li><li>PURL 从不持有你的资金，无法撤销、取消或找回任何交易。</li><li>如果使用 PURL 对你而言违法，请勿使用。</li><li>本条款可能变更；页面底部的日期显示最新版本。</li></ol>,
      },
    ],
  },
  {
    slug: 'privacy',
    group: G.legal,
    title: { en: 'Privacy', zh: '隐私' },
    desc: { en: 'What is stored and what is not.', zh: '存储什么、不存储什么。' },
    sections: [
      {
        id: 'privacy',
        title: { en: 'Privacy', zh: '隐私' },
        en: <ul><li>No accounts, no cookies, no analytics.</li><li>Your browser stores two things locally: your language and whether you connected a wallet.</li><li>Your wallet address is used in your browser to read the chain directly. It is not sent to PURL’s server.</li><li>The server fetches market data from GeckoTerminal and the chain; your requests to it carry no wallet data.</li></ul>,
        zh: <ul><li>无账户、无 Cookie、无统计分析。</li><li>你的浏览器在本地存储两项信息：你的语言，以及你是否连接过钱包。</li><li>你的钱包地址仅在浏览器中用于直接读取链上数据，不会发送到 PURL 的服务器。</li><li>服务器从 GeckoTerminal 和链上获取市场数据；你对服务器的请求不包含任何钱包数据。</li></ul>,
      },
    ],
  },
]

export const DOC_UPDATED = '2026-12-28'
export const docBySlug = (slug: string) => DOCS.find((d) => d.slug === slug)

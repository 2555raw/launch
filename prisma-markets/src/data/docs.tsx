import type { ReactNode } from 'react'
import { BRAND } from '../theme/tokens'

const N = BRAND.name
export type DocBlock =
  | { kind: 'p'; text: ReactNode }
  | { kind: 'defs'; items: { term: string; text: ReactNode }[] }
  | { kind: 'steps'; items: { title: string; text: string }[] }
  | { kind: 'fees'; items: { term: string; text: string }[] }
  | { kind: 'issuers' }
  | { kind: 'chains' }
  | { kind: 'faq'; items: { q: string; a: string }[] }
export type DocSection = { id: string; title: string; blocks: DocBlock[]; sub?: boolean }

export const DOC_SECTIONS: DocSection[] = [
  {
    id: 'overview',
    title: 'Overview',
    blocks: [
      { kind: 'p', text: `${N} is the unified marketplace for real-world assets. Stock tokens from Ondo, xStocks, Robinhood, Coinbase and bStocks trade in one place. Every swap and bridge is priced across bridges, exchanges and intent solvers, and you sign from your own address.` },
      { kind: 'p', text: `${N} never holds your funds. Transfers go from your own address through the routing contracts of LI.FI and the exchanges and bridges on each route, to the destination address you choose. Limit orders use Assetria’s own contract, AssetriaOrders.` },
      { kind: 'p', text: 'Tokenized Pools lists the liquidity pools of tokenized stocks across chains, and Asset Yield puts idle stocks and USDG on Robinhood Chain to work through Uniswap v3 and Spark Savings, from your own wallet.' },
    ],
  },
  {
    id: 'swap-and-bridge',
    title: 'Swap and Bridge',
    blocks: [
      { kind: 'defs', items: [{ term: 'Swap', text: 'Same chain. Trade one token for another on a single chain, e.g. USDC → EURC on Arc.' }, { term: 'Bridge', text: 'Across chains. Move an asset from one chain to another, swapping on the way if needed, e.g. ETH on Base → USDC on Arc.' }] },
      { kind: 'p', text: 'The Swap tab keeps both sides on the same chain. The Bridge tab lets you pick any source and any destination chain.' },
    ],
  },
  {
    id: 'how-a-transfer-works',
    title: 'How a transfer works',
    sub: true,
    blocks: [
      { kind: 'steps', items: [
        { title: 'Choose what to send and receive', text: 'Pick the token and chain on each side and enter an amount.' },
        { title: 'Compare routes', text: `${N} lists every available route, labelled Best Return and Fastest. Tap any route to select it. Quotes refresh about every minute.` },
        { title: 'Review and sign', text: 'Review shows the minimum you will receive, fees and estimated time. Some tokens need a one-time approval before the transfer.' },
        { title: 'Watch it settle', text: 'The route overlay shows each step as it happens: approval, send, bridge and receive, with explorer links for each transaction.' },
      ] },
    ],
  },
  {
    id: 'issuers-and-chains',
    title: 'Issuers and chains',
    sub: true,
    blocks: [
      { kind: 'p', text: `Every asset on ${N} is a token from a third-party issuer: stocks and ETFs, gold, private credit and treasuries. How each token is backed is set out by its issuer.` },
      { kind: 'issuers' },
      { kind: 'p', text: 'Issuers decide who may hold their tokens. Tokenized stocks are generally not available to residents of the United States and of sanctioned countries. Each asset page links to the issuer’s own description and terms.' },
    ],
  },
  {
    id: 'limit-orders',
    title: 'Limit orders',
    blocks: [
      { kind: 'p', text: `Limit orders buy a stock with USDG at or below your price, or sell it at or above your price, on Robinhood Chain. They run on ${N}’s own contract, AssetriaOrders, and fill in the stock’s Uniswap v3 pool.` },
      { kind: 'defs', items: [
        { term: 'Nothing is deposited', text: 'Placing an order records it in the contract and approves exactly what your open orders need. Your tokens stay in your wallet until a fill.' },
        { term: 'The limit is checked onchain', text: 'At fill time the contract takes the amount from your allowance, swaps it, sends the result to your wallet and checks you received at least your limit. If not, the fill reverts and nothing moves.' },
        { term: 'Who fills it', text: `Anyone can fill an open order, and earns the 0.2% tip set on it. ${N} runs a filler that checks open orders every few minutes, so an order can fill a few minutes after the price reaches it.` },
        { term: 'Cancel or expire', text: 'Cancel any open order from the Orders page, or let it expire. Revoking the allowance stops every order at once.' },
        { term: 'Not audited', text: 'The contract has no admin, no upgrade and no pause, and its source is public. It has not had a third-party audit. Start small.' },
      ] },
    ],
  },
  {
    id: 'tokenized-pools',
    title: 'Tokenized Pools',
    blocks: [
      { kind: 'p', text: 'Tokenized Pools lists the liquidity pools where tokenized stocks trade: 199 Uniswap v4 pools on Robinhood Chain and Base. Every one of them can be deposited into from here.' },
      { kind: 'defs', items: [
        { term: 'Liquidity', text: 'The dollar value of both tokens in the pool.' },
        { term: '24h volume', text: 'The dollar value traded in the pool over the last 24 hours.' },
        { term: 'Fee', text: 'The pool’s own fee tier, paid by traders to liquidity providers.' },
        { term: 'Fee APR', text: 'One day of fees at the current volume, times 365, divided by liquidity. Shown only where the pool states a fee tier. It changes with volume and is not a promise.' },
        { term: 'Adding liquidity', text: 'Open a pool and choose Add Liquidity. Set a price range and the amounts, approve each token once, and one transaction adds the position to your address. It earns the pool’s fee while the price is inside your range.' },
      ] },
    ],
  },
  {
    id: 'asset-yield',
    title: 'Asset Yield',
    blocks: [
      { kind: 'p', text: `Asset Yield puts what sits idle in your wallet on Robinhood Chain to work, through public contracts only. A tokenized stock goes into a one-sided Uniswap v3 band just above its price, where it earns the pool fee on every trade that reaches the band and is sold only if the price climbs through it. USDG goes into Spark Savings USDG, an ERC-4626 vault that accrues the Spark rate every second. ${N} adds no contract and takes no fee on either.` },
      { kind: 'defs', items: [
        { term: 'What is idle', text: 'When you connect, the page reads the balance of every tokenized stock the site lists on Robinhood Chain and your USDG, and for each stock picks the pool it would work in: a USDG pool with at least $1,000 of liquidity and the highest fee APR, or failing that the deepest pool of any quote.' },
        { term: 'The band', text: 'Presets of +2%, +5% and +10% above the current price, aligned to the pool’s tick spacing. The position holds only the stock, so nothing else is deposited and the shares stay yours while the price is below the band. Inside the band they earn the pool fee; through the top they have been sold at about the geometric mean of the two edges, which the page shows before you sign.' },
        { term: 'Stocks: the transaction', text: 'One approval of the stock token the first time, then one call to the Uniswap v3 position manager. The position is an NFT in your wallet and also appears on the Stock Pools page and in the Uniswap app. Stop closes it and returns whatever it holds, stock or quote, plus the fees.' },
        { term: 'Cash: Spark Savings USDG', text: 'Deposit sends USDG to the vault and you receive spUSDG, whose value in USDG grows at the per-second rate the vault reports. The page compounds that rate over a year to show the APY. Withdraw redeems a share of your spUSDG back to USDG in the same wallet, with no lock and no exit fee. The vault has a deposit cap set by Spark.' },
        { term: 'Working now', text: 'Every position your address holds in these pools, labelled Earning when the price is inside its band, Waiting when it holds only the stock below the band, and Sold when the price has gone through and it holds the quote. Your Spark balance is listed with them.' },
        { term: 'Risks', text: 'A band is a sale you agreed to: if the stock rises through it you no longer hold the stock. Fee APR is today’s figure at today’s volume. The Spark vault is a contract run and audited by Spark; its rate moves when Spark moves it, and a deposit is exposed to that contract. There is no insurance on any of it.' },
      ] },
    ],
  },
  {
    id: 'api',
    title: 'API',
    blocks: [
      { kind: 'p', text: `The API is the same reads the site makes, made by the server and served as JSON, open to anyone, no key, no sign-up, cached sixty seconds. Nothing is stored: when the cache expires the next call reads the chain (and the aggregator’s public record) again. Every response is {"ok": true, "readAt": "…", "data": …}; errors are {"ok": false, "error": "…"} with a 502. CORS is open, so a browser page can call it directly.` },
      { kind: 'defs', items: [
        { term: 'GET /api', text: 'Lists the endpoints.' },
        { term: 'GET /api/pools, /api/pools/base', text: 'Every tokenized-stock pool against the chain’s stablecoin: price, liquidity, day volume and the day’s move, with the pool and token addresses.' },
        { term: 'GET /api/assets', text: 'The stock list the site uses, with each asset’s tokens per chain.' },
        { term: 'GET /api/candles/{robinhood|base}/{pool}', text: 'Daily candles of one pool, oldest first: [unix, open, high, low, close, volume in dollars]. Cached thirty minutes.' },
        { term: 'Limits', text: 'Sixty-second cache per endpoint; one read in flight per endpoint, so a burst of calls shares one read. Be kind: it runs on one small server. Fields may be added; existing ones will not change meaning without a note in the changelog.' },
      ] },
    ],
  },
  {
    id: 'fees',
    title: 'Fees',
    blocks: [
      { kind: 'p', text: 'Every quote shows the full cost before you sign. A transfer can include:' },
      { kind: 'fees', items: [
        { term: `${N} fee`, text: `None by default on swaps and bridges. An operator can set one (VITE_PLATFORM_FEE); when set, it is shown on every quote before you sign.` },
        { term: 'Route fees', text: 'What the route itself charges, shown as one line in the quote. LI.FI, which prices and executes every trade, takes 0.25% of the amount sent on the routes it runs; a bridge or exchange on the route can add its own.' },
        { term: 'Network gas', text: 'paid in the source chain’s gas token' },
      ] },
      { kind: 'p', text: `Any ${N} fee and the route fees are taken from the token you send and are already inside the amount the quote says you will receive. Gas on Arc is paid in USDC.` },
    ],
  },
  {
    id: 'private-swaps',
    title: 'Swap to another wallet',
    blocks: [
      { kind: 'p', text: 'The Send to tab is a normal swap or bridge whose output is delivered to an address you type instead of the connected wallet, for example a cold wallet or an exchange deposit address.' },
      { kind: 'steps', items: [
        { title: 'Choose tokens and a destination', text: 'Pick the tokens, the amount and the receiving address. The address is checked before a quote is asked for.' },
        { title: 'Review', text: 'The quote is the same LI.FI route as on Swap or Bridge, with the receiving address set on it.' },
        { title: 'Sign', text: 'Your wallet sends the transaction; the output settles at the receiving address.' },
      ] },
      { kind: 'p', text: 'It is not a privacy tool: like every onchain trade, the sending and receiving addresses are both visible on the block explorer.' },
    ],
  },
  {
    id: 'tracking-a-transfer',
    title: 'Tracking a transfer',
    blocks: [
      { kind: 'p', text: `The swap card follows a transfer after you sign it: each step’s status, and a link to the transaction on each chain’s block explorer. A bridge reports one of these states:` },
      { kind: 'defs', items: [
        { term: 'Pending', text: 'Sent on the source chain, waiting for the bridge or destination transaction' },
        { term: 'Done', text: 'Received on the destination chain' },
        { term: 'Partial', text: 'Bridge completed but the destination swap did not; you received the bridged token' },
        { term: 'Refunded', text: 'The route could not complete and tokens were returned' },
        { term: 'Failed', text: 'The transfer did not go through, e.g. slippage exceeded or not enough balance' },
      ] },
    ],
  },
  {
    id: 'safety',
    title: 'Safety',
    blocks: [
      { kind: 'defs', items: [
        { term: 'Custody', text: 'Non-custodial. You sign every transaction from your own address.' },
        { term: 'Minimum received', text: 'Enforced onchain. If the price moves past your slippage setting, the transaction reverts.' },
        { term: 'Same-chain swaps', text: 'Atomic. A failed swap reverts completely.' },
        { term: 'Cross-chain transfers', text: 'If the bridge succeeds but the destination swap fails, you receive the bridged asset on the destination chain.' },
        { term: 'Contracts', text: `The routing contracts belong to LI.FI and to the exchanges and bridges on each route, and are audited by their own teams. Limit orders use ${N}’s own contract, AssetriaOrders, which has had no third-party audit.` },
        { term: 'Approvals', text: `Before a swap from an ERC-20 token, your wallet approves the aggregator's router to spend it. ${N} asks for an unlimited allowance once per token and chain so that later trades need one confirmation each; you can revoke it at any time from your wallet or a tool such as revoke.cash, and the next trade will ask again.` },
      ] },
    ],
  },
  {
    id: 'audit',
    title: 'Contracts and audits',
    blocks: [
      { kind: 'p', text: `${N} has one contract of its own, AssetriaOrders, for limit orders. Everything else goes to contracts run by others. Your wallet names the contract before you sign.` },
      { kind: 'defs', items: [
        { term: 'Limit orders', text: 'AssetriaOrders at 0x4694dd917a80faab64b0c2f818068f76d8e7de18 on Robinhood Chain, written for Assetria: no admin, no upgrade, no pause. Source in contracts/AssetriaOrders.sol. Not audited by a third party.' },
        { term: 'Swap and Bridge', text: 'LI.FI’s routing contracts, and the exchanges, bridges and solvers on the route it picks. Each is audited by its own team.' },
        { term: 'Asset Yield', text: 'The Uniswap v3 position manager on Robinhood Chain for stock bands, and Spark Savings USDG for cash. Both are audited by their own teams.' },
        { term: 'Tokenized assets', text: 'Each token is issued and controlled by its issuer, under the issuer’s own terms.' },
        { term: `${N} itself`, text: `Neither the site nor AssetriaOrders has had a third-party audit. Check every transaction in your wallet before you sign it.` },
      ] },
    ],
  },
  {
    id: 'supported-chains',
    title: 'Supported chains',
    blocks: [{ kind: 'chains' }],
  },
  {
    id: 'faq',
    title: 'FAQ',
    blocks: [
      { kind: 'faq', items: [
        { q: 'Why is Robinhood Chain the default?', a: `Robinhood Chain hosts the deepest pools of tokenized stocks today, and ${N} is native there. Any other supported chain is one tap away in the token picker.` },
        { q: 'Why does the fastest route pay a little less?', a: 'Faster routes use solvers and bridges that settle in seconds and charge a small premium for it. Best Return waits a little longer for the route that gives you the most.' },
        { q: 'How long does a bridge take?', a: 'Most bridges settle in under two minutes. Routes through canonical bridges can take longer; the estimated time is shown on every quote.' },
        { q: 'My transfer is pending for a long time. What do I do?', a: 'Open the transfer in the tracker. If the source transaction confirmed, the bridge will complete or refund by itself. If a destination swap failed you receive the bridged token instead.' },
        { q: 'Why does a stock show no route?', a: 'No pool or solver could price that stock token at that moment, most often outside US market hours. It is marked and left out of the order; try again later.' },
        { q: 'Why was my quote refused?', a: 'Some sources refuse VPN and proxy connections, and issuers restrict certain residents. Turn the VPN off and try again; if it persists the source is unavailable in your region.' },
        { q: 'Can I add liquidity to a tokenized stock pool?', a: 'Tokenized Pools lists every pool with its DEX, so you can add liquidity there. On Robinhood Chain, Asset Yield can also place an idle stock in a one-sided Uniswap v3 band from your wallet.' },
        { q: 'Do I need an account?', a: `No. ${N} is non-custodial: connect a wallet and sign each transaction. There is nothing to register and no data to hand over.` },
      ] },
    ],
  },
]

export const BETA_NOTES = [
  { title: 'New integrations keep arriving', text: 'More issuers and chains are added as each one is checked.' },
  { title: 'Pages and features can change', text: 'Layouts, options and flows are updated as new products join.' },
  { title: 'Routes depend on third parties', text: `Prices and liquidity come from the protocols ${N} connects to, so a route available now may be missing later, most often outside US market hours.` },
]

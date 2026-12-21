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
      { kind: 'p', text: `${N} is an onchain market for Chinese stocks and commodities on BNB Chain. Tokenized shares of Alibaba, PDD, Tencent, Xiaomi, Meituan, JD.com, Baidu and others, the China large-cap and China internet ETFs, and gold, silver, oil, copper, uranium and other commodities trade in one place, paid in USDT or BNB, from your own wallet.` },
      { kind: 'p', text: `${N} never holds your funds. Swaps go from your own address through the routing contracts of LI.FI and PancakeSwap to the address you choose. Every asset listed has been checked with a live quote before it was added.` },
      { kind: 'p', text: `Every price and data feed ${N} serves is signed with ML-DSA-65, NIST’s post-quantum signature standard, and checked in your browser. That protects the data. Your wallet keys use BNB Chain’s standard cryptography, as with any other app; the Quantum Vault is the one place where funds can be held behind a post-quantum (Lamport) signature.` },
    ],
  },
  {
    id: 'swap-and-bridge',
    title: 'Swap and Bridge',
    blocks: [
      { kind: 'defs', items: [{ term: 'Swap', text: 'On BNB Chain. Trade one token for another, e.g. BNB → USDT or USDT → BABAB.' }, { term: 'Bridge', text: 'Into BNB Chain. Bring funds you hold on another chain to BNB Chain, swapping on the way if needed, e.g. USDC on Ethereum → USDT on BNB Chain.' }] },
      { kind: 'p', text: 'The Swap tab trades on BNB Chain. The Bridge tab lets you pick the chain you are coming from; the destination is always BNB Chain.' },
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
    title: 'Issuers',
    blocks: [
      { kind: 'p', text: `Every asset on ${N} is a token from a third-party issuer: Chinese stocks, the China large-cap ETF, gold, silver, oil and other commodities. How each token is backed is set out by its issuer.` },
      { kind: 'issuers' },
      { kind: 'p', text: 'Issuers decide who may hold their tokens. Tokenized stocks are generally not available to residents of the United States and of sanctioned countries. Each issuer’s page sets out how its tokens are backed and redeemed.' },
    ],
  },
  {
    id: 'rodra-pools',
    title: 'Stock Pools',
    blocks: [
      { kind: 'p', text: `Stock Pools is where you provide that liquidity. It reads every PancakeSwap v3 pool of a tokenized stock on BNB Chain from the factory, against USDT, USDC and BNB at every fee tier, and lets you open, top up, collect from and close positions from ${N}, signed in your own wallet. ${N} adds no contract and takes no fee on it.` },
      { kind: 'defs', items: [
        { term: 'Where the numbers come from', text: 'The pool list, the price and the tick from the chain, refreshed every minute. Liquidity and volume in dollars from DexScreener. Fee APR is one day of the pool fee at the current volume, times 365, divided by the liquidity: a snapshot, not a forecast.' },
        { term: 'Range', text: 'Presets of ±2%, ±5%, ±10% and ±25% around the current price, full range, or your own bounds. A tighter range earns a larger share of the fees while the price is inside and stops earning when it leaves; a full-range position always earns, but less.' },
        { term: 'Amounts', text: 'Type one side and the other follows from the range and the price. Outside the range only one token is needed. The minimums sent with the transaction allow 0.5% of movement; the deadline is 20 minutes.' },
        { term: 'The transaction', text: 'One approval per token the first time, then one call to the PancakeSwap v3 position manager. BNB is sent as BNB and wrapped inside the call, with any excess refunded in the same transaction. The position is an NFT held by your address.' },
        { term: 'Your positions', text: 'Every position your address holds in these pools, with the amounts it represents at the current price, whether the price is inside its range, and the fees it has earned but not yet collected. Collect pays the fees out; Remove takes out a share and the fees together, and closing the position burns the NFT.' },
        { term: 'Impermanent loss', text: 'A position is a bet the price stays inside the range. If the stock rises past the top you hold only the quote token; if it falls below the bottom you hold only the stock. The fees are the compensation for taking that side of every trade.' },
      ] },
    ],
  },
  {
    id: 'long-and-short',
    title: 'Long and Short',
    blocks: [
      { kind: 'p', text: `Perpetual contracts on Chinese and US companies, traded on Aster’s order book with USDT from BNB Chain. A long gains when the price rises, a short when it falls. A contract is not a share: it carries no ownership, votes or dividends. ${N} adds no fee; Aster’s trading fee and funding apply.` },
      { kind: 'steps', items: [
        { title: 'Enable trading', text: 'One free signature lets a key made in your browser place perp orders for 30 days. It cannot withdraw. It is stored encrypted on your device and you can revoke it from the trade page.' },
        { title: 'Deposit USDT', text: 'From your wallet to Aster’s vault contract on BNB Chain, credited to your own Aster account.' },
        { title: 'Open and close', text: 'Pick long or short, the margin and the leverage. Orders fill at once within 1% of the mark price; whatever cannot fill is cancelled. Margin is isolated, so a position can lose its own margin and not the rest of your balance.' },
        { title: 'Withdraw', text: 'On asterdex.com with the same wallet.' },
      ] },
    ],
  },
  {
    id: 'launchpad',
    title: 'Launchpad',
    blocks: [
      { kind: 'p', text: `Creates a token through Flap’s portal contract on BNB Chain, with no buy or sell tax, trading at once on Flap’s bonding curve against BNB. ${N} adds no fee: you pay the network fee and your optional first buy.` },
      { kind: 'p', text: 'Your browser also signs the token’s address, creator and terms with ML-DSA-65 (NIST FIPS 204) and puts the hash of the signing key in the token’s metadata. The launch page checks a certificate against both. It proves which token is the original; it does not make the token itself quantum-proof.' },
    ],
  },
  {
    id: 'auto-invest',
    title: 'Auto-Invest',
    blocks: [
      { kind: 'p', text: `A recurring buy of one listed asset: the amount, the cadence (daily, weekly, every two weeks, monthly) and the stablecoin to pay with. Plans are stored in your browser for the wallet that made them; nothing is deposited anywhere.` },
      { kind: 'steps', items: [
        { title: 'Set it up', text: 'Pick the asset and its version (issuer and chain), the amount in dollars, the cadence and the pay token. The first buy can run right away or wait for the first scheduled date.' },
        { title: 'On its day', text: `${N} reminds you, prices the buy through the aggregator, approves the pay token once if needed, and asks your wallet to confirm the swap. Nothing moves before that confirmation.` },
        { title: 'Pause or remove', text: 'A plan is a note on your device. Pause it, change it or remove it at any time; the history of buys and their transactions stays with it.' },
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
        { term: 'GET /api/indexes', text: 'Every index on BNB Chain: address, symbol, name, supply, NAV and TVL at the pools, and each component’s units per share, price, weight and pool.' },
        { term: 'GET /api/pools', text: 'Every tokenized-stock PancakeSwap v3 pool on BNB Chain against USDT: price, liquidity, day volume and the day’s move, with the pool and token addresses.' },
        { term: 'GET /api/assets', text: 'The stock list the site uses, with each asset’s tokens on BNB Chain.' },
        { term: 'GET /api/candles/bsc/{pool}', text: 'Daily candles of one pool, oldest first: [unix, open, high, low, close, volume in dollars]. Cached thirty minutes.' },
        { term: 'Limits', text: 'Sixty-second cache per endpoint; one read in flight per endpoint, so a burst of calls shares one read. Be kind: it runs on a small server. Fields may be added; existing ones will not change meaning without a note in the changelog.' },
      ] },
    ],
  },
  {
    id: 'rodra-index',
    title: 'Index',
    blocks: [
      { kind: 'p', text: `An index is a basket of tokenized stocks as one ERC-20 on BNB Chain, bought and sold with USDT through PancakeSwap v3 pools. Each share is backed by a fixed number of units of every stock in it, set when the index is created and never changed, held by the index contract. Buying an index goes through the router, which buys exactly those units in each stock's PancakeSwap v3 pool, issues the shares and refunds the USDT it did not need, all in one transaction. Selling does the same in reverse. Redeeming hands you the stocks themselves, with no pool and no fee. The contracts are open source, verified on Sourcify, and unaudited.` },
      { kind: 'defs', items: [
        { term: 'Units, not weights', text: 'The weights shown are the units at today’s prices. Nothing rebalances and nobody manages the basket. An index created with equal value per stock drifts as prices move, like a buy-and-hold basket would.' },
        { term: 'The price floor', text: 'Every leg of a buy or sell carries a limit the page sets from the pools’ spot prices, one percent by default. A thin or moved pool makes the whole transaction revert instead of filling one leg badly.' },
        { term: 'The fee', text: `The router charges 0.25% (capped at 1% in the code) on the USDT side of a buy or sell and pays it to ${N}’s treasury, the address set on the router. Redeeming in kind is free for everyone.` },
        { term: 'The cap', text: 'Each index has a cap on its share supply, set by whoever created it. It is the only lever the creator has: there is no function in the index contract that moves the stocks anywhere but back to a redeemer. Caps start small while the contracts are new.' },
        { term: 'Who can create one', text: `Anyone can create an index on the factory with their own name, stocks and units. The page marks the ones ${N} created; community indexes are listed with the wallet that made them.` },
        { term: 'Risk', text: `The contracts are unaudited. The index holds the stocks behind the shares, so a bug there is a loss of those stocks. The source and compiled bytecode are in the repository, tested against BNB Chain's live state. Read them before you trust them with more than you would lose.` },
        { term: 'Verify the contracts', text: `The /contracts page rebuilds the factory, the router and the Quantum Vault from the source in your browser and compares them byte for byte with what is on the chain, with the owner, treasury and fee read live. All three are also verified on Sourcify with an exact match.` },
      ] },
    ],
  },
  {
    id: 'vaults',
    title: 'Vaults',
    blocks: [
      { kind: 'p', text: `A target allocation across up to twelve listed assets on one chain, curated from a template or built by hand, held in your own wallet. ${N} reads balances and prices live, computes how far each asset has drifted from its target, and plans the trades back to target when the vault passes its drift threshold or its scheduled date.` },
      { kind: 'defs', items: [
        { term: 'Rule', text: 'Weekly, monthly, quarterly, or only when it drifts. A drift-only vault has no date.' },
        { term: 'Threshold', text: 'The drift, in percentage points, that makes a rebalance due: 2, 5 or 10.' },
        { term: 'Rebalance', text: 'Sells of the overweight assets and buys of the underweight ones, each priced through the aggregator and confirmed in your wallet one by one. A rebalance you start can be stopped between trades.' },
        { term: 'Funding', text: 'Add the quote stablecoin and the next rebalance buys the assets by weight.' },
      ] },
    ],
  },
  {
    id: 'phase-4',
    title: 'Charts, backtests, your own index',
    blocks: [
      { kind: 'p', text: `Everything below reads BNB Chain directly or through the ${N} API.` },
      { kind: 'defs', items: [
        { term: 'Stock pages and charts (/assets/TICKER)', text: `Daily candles from the stock’s own pool, up to 90 days, the move over 1, 7 and 30 days, the pool, the featured indexes that hold it, and buy, order and Auto-Invest buttons. Candles come from GeckoTerminal’s public record of the pool, cached by the ${N} server.` },
        { term: 'Backtest', text: 'A basket bought at its weights on the first day of the window and held at fixed units, valued at each stock’s daily close in its pool, against FXI, the China large-cap ETF, over the same days, with best and worst day and the deepest drop. No fees or slippage. On every index, in the vault composer and before you make an index. Past moves are not a promise.' },
        { term: 'Make your own index (/index/create)', text: 'Up to 20 stocks and your weights become fixed units at today’s pool prices, one share worth one dollar at creation, deployed from your wallet through the open index factory on BNB Chain. At most 1,000,000 shares. A few name prefixes and tickers starting with VX are reserved by the factory. The creator is the index’s owner, which can only change the share cap.' },
        { term: 'Community indexes (/index/community)', text: `Every index anyone made with the factories, with the wallet that made it. Not curated, not promoted, not reviewed by ${N}: read what is in one before buying it. Each has a page at /index/CHAIN/ADDRESS.` },
        { term: 'Watchlist and alerts (/watchlist)', text: `Starred stocks and price levels stay in your browser. While a ${N} tab or the installed app is open, the page checks the pools every minute and notifies you when a level is crossed. To trade at a level instead, place an order.` },
      ] },
    ],
  },
  {
    id: 'orders',
    title: 'Orders',
    blocks: [
      { kind: 'p', text: 'Limit and stop orders on any asset listed on BNB Chain. An order names an asset, a side, a trigger price and a size, and is stored in your browser for the wallet that placed it.' },
      { kind: 'defs', items: [
        { term: 'Limit buy', text: 'Buys when the price falls to your level or lower.' },
        { term: 'Stop buy', text: 'Buys when the price breaks above your level.' },
        { term: 'Limit sell', text: 'Sells when the price rises to your level or higher.' },
        { term: 'Stop sell', text: 'A stop-loss: sells when the price falls to your level or lower.' },
        { term: 'Watching', text: `The price is checked every 30 seconds while ${N} is open, including the installed app, through the same feed that prices swaps. A level crossed while the app was closed triggers on the next open.` },
        { term: 'Fill', text: 'The fill is a market swap at the moment you confirm it, through the best route, so it lands at or near your level. Nothing is filled without that confirmation.' },
      ] },
    ],
  },
  {
    id: 'agent',
    title: 'Agent',
    blocks: [
      { kind: 'p', text: `Ask for an order, a recurring buy or a vault in plain words. The agent reads the market snapshot, the live price feed and your wallet through a fixed set of tools, and returns each action as a card with every field filled in. Approving the card saves a normal order, plan or vault; dismissing it leaves nothing behind. Your wallet still confirms every trade afterwards.` },
      { kind: 'defs', items: [
        { term: 'Your key', text: `Bring your own Anthropic or OpenAI key. It is stored in your browser only and sent, with your messages and the tool results, straight to that provider over HTTPS. ${N} has no server in that path.` },
        { term: 'No key', text: 'A small built-in helper understands the common phrasings and drafts the same cards without sending anything anywhere.' },
        { term: 'Tools', text: 'Four that read (search assets, price, holdings, activity) and three that draft (an order, a plan, a vault). The model cannot call anything else, and none of the tools can sign, send or move funds.' },
        { term: 'Approval', text: 'The agent proposes, you approve, your wallet confirms. There is no mode that skips a step.' },
      ] },
    ],
  },
  {
    id: 'fees',
    title: 'Fees',
    blocks: [
      { kind: 'p', text: 'Every quote shows the full cost before you sign. A transfer can include:' },
      { kind: 'fees', items: [
        { term: `${N} fee`, text: `None by default on swaps, bridges, Auto-Invest buys, order fills, vault rebalances and agent trades. An operator can set one (VITE_PLATFORM_FEE); when set, it is shown on every quote before you sign.` },
        { term: 'Index buys and sells', text: `The index router charges 0.25% on the USDT side, paid to ${N}’s treasury. Shown on each index before you sign. Redeeming in kind is free.` },
        { term: 'Route fees', text: 'What the route itself charges, shown as one line in the quote. LI.FI, which prices and executes every trade, takes 0.25% of the amount sent on the routes it runs; a bridge or exchange on the route can add its own.' },
        { term: 'Network gas', text: 'paid in the source chain’s gas token' },
      ] },
      { kind: 'p', text: `Any ${N} fee and the route fees are taken from the token you send and are already inside the amount the quote says you will receive. Gas on BNB Chain is paid in BNB.` },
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
        { term: 'Contracts', text: `Swaps and bridges run through LI.FI’s and PancakeSwap’s routing contracts, which are open source and audited for those projects. ${N}’s own contracts (index factory, index router and Quantum Vault) are open source, verified on Sourcify, and unaudited: use small amounts while they are new.` },
        { term: 'Approvals', text: `Before a swap from an ERC-20 token, your wallet approves the aggregator's router to spend it. ${N} asks for an unlimited allowance once per token and chain so that recurring buys and rebalances need one confirmation each; you can revoke it at any time from your wallet or a tool such as revoke.cash, and the next trade will ask again.` },
        { term: 'Automation', text: `Plans, vaults, orders and agent proposals live in your browser. Nothing runs while the site is closed, nothing is executed without a confirmation in your wallet, and ${N} never holds keys, funds or allowances of its own.` },
      ] },
    ],
  },
  {
    id: 'contracts',
    title: 'Contracts',
    blocks: [
      { kind: 'p', text: `${N}’s own contracts on BNB Chain. All three are open source and verified on Sourcify with an exact match of both the deployment and the code. None has been audited by a third party.` },
      { kind: 'defs', items: [
        { term: 'Index factory', text: '0x180053ca604ef797141A1A8801fBF86825dbdE47. Creates every index token. No owner, no admin, no upgrade.' },
        { term: 'Index router', text: '0x1B40711bee182dB336599B256875Bb781971A179. Buys and sells index shares with USDT through PancakeSwap v3 in one transaction and holds nothing between transactions. Its owner can change the treasury and the fee, up to 1%.' },
        { term: 'Quantum Vault', text: '0x0eEcaA31310E412A61271C18091c536Cc48FA813. Funds move only with a Lamport one-time signature. No owner, no admin, no upgrade.' },
        { term: 'Check them yourself', text: 'The /contracts page rebuilds each one from source in your browser and compares it byte for byte with the chain.' },
      ] },
    ],
  },
  {
    id: 'supported-chains',
    title: 'BNB Chain, and where you can bridge from',
    blocks: [{ kind: 'chains' }],
  },
  {
    id: 'faq',
    title: 'FAQ',
    blocks: [
      { kind: 'faq', items: [
        { q: 'Why only BNB Chain?', a: `BNB Chain has the deepest pools for tokenized Chinese stocks and gold today (bStocks, xStocks, Ondo and Tether on PancakeSwap), the largest Chinese-speaking onchain community, low fees and USDT as the dollar. Keeping everything on one chain means one wallet network, one gas token and no bridging between your own holdings. If your funds are on another chain, the Bridge tab brings them to BNB Chain in one step.` },
        { q: 'Why does the fastest route pay a little less?', a: 'Faster routes use solvers and bridges that settle in seconds and charge a small premium for it. Best Return waits a little longer for the route that gives you the most.' },
        { q: 'How long does a bridge take?', a: 'Most bridges settle in under two minutes. Routes through canonical bridges can take longer; the estimated time is shown on every quote.' },
        { q: 'My transfer is pending for a long time. What do I do?', a: 'Open the transfer in the tracker. If the source transaction confirmed, the bridge will complete or refund by itself. If a destination swap failed you receive the bridged token instead.' },
        { q: 'What do I hold after buying an index?', a: 'One ERC-20 token, backed by fixed units of every asset inside it and held by the index contract. You can sell it for USDT or redeem it for the assets themselves at any time.' },
        { q: 'Why does a stock show no route?', a: 'No pool or solver could price that token at that moment, most often outside the trading hours of the stock behind it. Try again later.' },
        { q: 'Why was my quote refused?', a: 'Some sources refuse VPN and proxy connections, and issuers restrict certain residents. Turn the VPN off and try again; if it persists the source is unavailable in your region.' },
        { q: 'Are Baoqi’s contracts audited?', a: 'No. They are open source, verified on Sourcify and checked byte for byte on the /contracts page, but no third party has audited them. Use small amounts while they are new.' },
        { q: 'Can I add liquidity to a tokenized stock pool?', a: 'Yes. Open the pool under Stock Pools and choose Add. Set a price range and the amounts, approve each token once, and one transaction adds the position.' },
        { q: 'Do I need an account?', a: `No. ${N} is non-custodial: connect a wallet and sign each transaction. There is nothing to register and no data to hand over.` },
      ] },
    ],
  },
]

export const BETA_NOTES = [
  { title: 'New integrations keep arriving', text: 'More Chinese stocks and commodities on BNB Chain are added as each one is checked with a live quote.' },
  { title: 'Pages and features can change', text: 'Layouts, options and flows are updated as new products join.' },
  { title: 'Routes depend on third parties', text: `Prices and liquidity come from the protocols ${N} connects to, so a route available now may be missing later, most often outside the trading hours of the stock behind it.` },
]

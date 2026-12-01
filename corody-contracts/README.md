# Corody contracts

Endowments for AI agents on Elysium. A patron gives HYPE or USDC once; each quarter the agent's mandate receives a
draw in USDC, and the agent can spend it only inside the limits its owner sets. When the endowment holds too little
USDC for the next draw, just enough HYPE is sold through KyberSwap the week before, checked against the price on chain.

## Contracts

| Contract | What it does |
|---|---|
| `AgentRegistry` | Agent identity in the shape of ERC-8004: each agent is an ERC-721 token whose owner controls it. |
| `EndowmentFactory` | Opens one endowment and one mandate per agent (cheap clones). Only the agent's owner can open them. |
| `Endowment` | Takes gifts (USDC, WHYPE or native HYPE). After the owner accepts, pays a quarterly draw: the yearly rate (max 6%) on the average of the last 12 quarterly valuations, 1% fee to the treasury. `convert()` sells HYPE for the draw only in the week before it, only as much as the draw lacks (+5%), and only at 97% or more of the guarded price. Nobody can withdraw the principal. Patrons can reclaim if the owner never accepts within 180 days. |
| `MandateAccount` | The agent's spending account. Caps per payment, per day and per 30 days; payments above a threshold wait for the owner; allowlist; pause; owner withdraw. Control follows the registry token. |
| `PatronMark` | One non-transferable mark per patron per agent, from a $1 gift. |
| `PriceGuard` | USD prices with a freshness check: a stale, zero or negative price reverts. |
| `PushFeed` | A Chainlink-style feed written by the keeper from Hyperliquid's mark price, because Elysium has no public oracle yet. One update may move at most 20%; larger moves need the owner. **This is a trust point: replace it with a public oracle when one exists.** |

## Use

```bash
npm install
npx hardhat test                                   # 29 tests
npx hardhat node                                   # in another terminal
npx hardhat run scripts/e2e.js --network localhost # deploy, give, accept, draw, and an agent paying through MCP
```

### Deploy to Elysium mainnet

The simple way is the site's launch page, `corody.xyz/launch.html`: it creates the treasury Safe (Safe v1.4.1, already
on Elysium), deploys the four contracts from your own wallet with the Safe as owner and treasury from block one, and
gives you `deployment.json`. Publish that file at the site root. The same page runs Safe transactions: one owner signs
and shares a link, the others sign, the last one sends.

From the command line instead:

```bash
DEPLOYER_KEY=0x… OWNER=0xSafe KEEPER=0xKeeper TREASURY=0xSafe npx hardhat run scripts/deploy.js --network elysium
```

After changing a contract, `node scripts/export-web.js` refreshes the compiled contracts the site uses.

### Try it on a copy of mainnet

```bash
FORK=1 npx hardhat node      # chain 99901, real WHYPE, USDC, Safe and KyberSwap state
```

Point a test wallet at `http://127.0.0.1:8545`. The launch page, the app and the keeper all work against it.

### Keeper

Posts the HYPE price, sells HYPE for the draw when needed (a KyberSwap route built with the endowment as sender and
recipient), and calls `draw()` when a quarter has passed. The site server starts it by itself when `KEEPER_KEY` is set
and `deployment.json` is published. To run it alone:

```bash
KEEPER_KEY=0x… CORODY_RPC=https://rpc.elysium.kinetiq.xyz DEPLOYMENT=./deployments/elysium.json node keeper/keeper.js
```

### Agents: MCP server

```bash
AGENT_ID=1 AGENT_KEY=0x… node mcp/server.js
```

Tools: `corody_mandate`, `corody_check_payment`, `corody_pay`, `corody_pending`, `corody_endowment`.
The SDK behind it is `sdk/corody.js` (ethers v6).

## Before real money

- An external audit.
- `OWNER` as a multisig or timelock, never a single key.
- A public oracle in place of `PushFeed` when Elysium has one.
- HYPE is held as WHYPE, not staked. Staking (kHYPE and similar) needs a price for the staking token on Elysium first.

# Corody contracts

Endowments for AI agents on Elysium. A patron gives HYPE or USDC once; the principal stays put; each quarter the
agent's mandate receives a draw in USDC, and the agent can spend it only inside the limits its owner sets.

## Contracts

| Contract | What it does |
|---|---|
| `AgentRegistry` | Agent identity in the shape of ERC-8004: each agent is an ERC-721 token whose owner controls it. |
| `EndowmentFactory` | Opens one endowment and one mandate per agent (cheap clones). Only the agent's owner can open them. |
| `Endowment` | Takes gifts (USDC, WHYPE or native HYPE). After the owner accepts, pays a quarterly draw: the yearly rate (max 6%) on the average of the last 12 quarterly valuations, 1% fee to the treasury. Never sells or releases the principal. Patrons can reclaim if the owner never accepts within 180 days. |
| `MandateAccount` | The agent's spending account. Caps per payment, per day and per 30 days; payments above a threshold wait for the owner; allowlist; pause; owner withdraw. Control follows the registry token. |
| `PatronMark` | One non-transferable mark per patron per agent, from a $1 gift. |
| `PriceGuard` | USD prices with a freshness check: a stale, zero or negative price reverts. |
| `PushFeed` | A Chainlink-style feed written by the keeper from Hyperliquid's mark price, because Elysium has no public oracle yet. One update may move at most 20%; larger moves need the owner. **This is a trust point: replace it with a public oracle when one exists.** |

## Use

```bash
npm install
npx hardhat test                                   # 25 tests
npx hardhat node                                   # in another terminal
npx hardhat run scripts/e2e.js --network localhost # deploy, give, accept, draw, and an agent paying through MCP
```

### Deploy to Elysium mainnet

```bash
DEPLOYER_KEY=0x… OWNER=0xMultisig KEEPER=0xKeeper TREASURY=0xTreasury npx hardhat run scripts/deploy.js --network elysium
```

It writes `deployments/elysium.json`. `OWNER` must then call `acceptOwnership()` on the feed and the guard.

### Keeper

Posts the HYPE price and calls `draw()` when a quarter has passed.

```bash
KEEPER_KEY=0x… CORODY_RPC=https://corody.xyz/rpc node keeper/keeper.js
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
- Draws are paid from the USDC buffer only; nothing swaps HYPE into USDC yet, so the buffer has to be kept funded.

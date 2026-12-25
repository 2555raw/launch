# VEILORA — Internal security review

> **This is an internal review, not an independent audit.** It was written by the same team
> (an AI coding assistant working for the project owner) that wrote the code. No external firm
> has reviewed VEILORA. At the owner's request the agent vault targets BNB Smart Chain mainnet
> anyway: anyone using it does so with real funds and without an external audit, and should start
> with amounts they can lose.
>
> RAILGUN's own contracts are outside this review: VEILORA uses them as deployed and relies on
> RAILGUN's published audits ([docs.railgun.org](https://docs.railgun.org)).

## Scope

| In scope | Commit |
|---|---|
| `contracts/contracts/AgentVault.sol`, `AgentVaultFactory.sol` | branch `claude/gallant-feynman-tx0urh` |
| `app/src/railgun/*` (account derivation, engine start, transaction building) | same |
| `server/src/*` (proxies, agent routes, runner, static hosting) | same |

## Method

1. Manual line-by-line review of the contracts against their stated rules (agent can only swap,
   output always to the vault, owner always able to withdraw).
2. Unit tests (Hardhat, 30 tests) for each rule, including a re-entrant token, expired and revoked
   agents, path loops, slippage, daily limits and price feeds. Coverage: 100 % lines and functions,
   91 % branches (AgentVault), 88 % (factory).
3. Fork tests against the real PancakeSwap V2 router and real Chainlink feeds on BSC mainnet state:
   0.5 WBNB → USDT through `agentSwap`, a failed withdrawal attempt by the agent, and the V-01
   attack reproduced on the real pool (see V-01).
4. Static analysis: **Slither** (81 detectors, excluding informational): 7 results, all reviewed below.
5. Browser tests (Playwright) of the private-account derivation and the production CSP.
6. Server tests (node:test) of input validation, signature checks and headers.

Not done: formal verification, fuzzing with Echidna/Foundry (Foundry could not be installed in the
build environment), mainnet transactions through RAILGUN, a review of RAILGUN's code.

## Findings

Severity: **High** — loss of funds or of privacy that the design must fix before mainnet.
**Medium** — loss bounded by settings, or a privacy leak the user may not expect. **Low** — limited
impact or unlikely. **Info** — no direct risk.

| ID | Severity | Title | Status |
|---|---|---|---|
| V-01 | High | Slippage floor uses the pool's spot price, which a malicious agent can move | **Fixed** (Chainlink check) |
| V-02 | Medium | One runner key is the agent for every vault that uses the hosted runner | Open — mitigated by limits |
| V-03 | Medium | The derivation signature is a spend key; a phishing site could ask for it | Mitigated (warning), open |
| V-04 | Medium | Submitting private swaps from your own wallet links you to them | Acknowledged, shown in UI |
| V-05 | Low | Default POI node is a community test node | Open — configure for production |
| V-06 | Low | Strategy-request replay protection is in memory | Acknowledged |
| V-07 | Low | The 0x proxy can be used by anyone for BSC quotes | Mitigated (rate limit, allow-list) |
| V-08 | Low | The agent can pause a vault (griefing) | By design |
| V-09 | Info | Slither: event after external call in `receive()` | No issue |
| V-10 | Info | Slither: timestamp comparisons | No issue |
| V-11 | Info | Bundled `vm-browserify` contains `eval` | No issue under CSP |
| V-12 | Info | Same-amount withdrawal warning is a local heuristic | Acknowledged |
| V-13 | Low | Agent trades now depend on Chainlink feeds being correct and live | Acknowledged |
| V-14 | Info | Slither: unused return values of `latestRoundData` | No issue |

### V-01 — Slippage floor uses the pool's spot price (High, fixed)

**Description.** `agentSwap` checks `minAmountOut ≥ quote × (1 − maxSlippageBps)`, where `quote` is
`router.getAmountsOut` *in the same transaction*. If the price was moved just before the swap,
the quote moves with it and the floor no longer protects the vault.

**Evidence.** `AgentVault.sol`, `_checkSlippage`. A malicious agent that is a contract can, in one
transaction, borrow, push the pool price down, call `agentSwap` (the floor follows the bad price),
and restore the price for profit. An honest agent can still be sandwiched by a third party, but
then its own off-chain `minAmountOut` (the runner asks for half the allowed slippage from a quote
taken before sending) does protect it.

**Impact.** For a malicious or compromised agent: up to the whole `maxTrade` per swap and
`maxDaily` per token per day. Not the rest of the vault: withdrawals stay owner-only.

**Fix.** The owner sets a Chainlink TOKEN / USD feed per token (`setPriceFeed`, with a maximum
age). `agentSwap` now also requires `minAmountOut ≥ oracleAmountOut × (1 − maxSlippageBps)`, where
`oracleAmountOut` converts at the feeds' prices. The router refuses to pay out less than
`minAmountOut`, so a pool pushed below the feed price makes the swap revert. Missing, stale
(older than the owner's maximum age, at most one day), future-dated or non-positive prices stop
the swap. The pool-quote check stays as a second bound.

**Verification.**
- Unit test: pool pushed to half price; a minimum that passes the pool check is refused with
  `BelowOraclePrice`; a minimum at the feed floor is refused by the router.
- Fork test on real BSC state: a 3,000 BNB sale moved the real WBNB/USDT pool's quote for 0.5 WBNB
  from 231.59 to 155.11 USDT while Chainlink BNB/USD said 232.53. The agent's swap at the pushed
  price was refused with `BelowOraclePrice`.

**What remains.** A malicious agent can still trade at up to `maxSlippageBps` below the feed price,
on every trade, up to the limits. Keep the slippage bound tight (the default vault is 1 %).

### V-02 — One runner key for many vaults (Medium, open)

**Description.** The hosted runner uses one key (`VEILORA_AGENT_KEY`) for every vault whose
owner appointed it. If the server is compromised, that key is too, and with V-01 it could extract
value from each vault up to its limits.

**Impact.** Bounded per vault by its limits and expiry; owners can `revokeAgent` or `pause` at once.

**Fix.** Short agent expiries (the UI defaults to 7 days); keep the key in a KMS/HSM or a separate
signer process. With V-01 fixed, a stolen key can only trade within the slippage bound of the
Chainlink price.

### V-03 — The derivation signature can spend the private balance (Medium, mitigated)

**Description.** The private account is derived from a wallet signature of a fixed message. A
site that copies the message and gets the user to sign it can derive the same account.

**Evidence.** `app/src/railgun/account.ts`, `DERIVATION_MESSAGE`. The message itself says: "Anyone
who has this signature can spend your private balance: only sign it on the VEILORA app."

**Fix options.** Move to an EIP-4361 (Sign-In with Ethereum) message bound to the app's domain,
which MetaMask and others check against the site asking. That changes every derived account, so
it must be decided before launch, with the production domain fixed.

### V-04 — Self-submission links the submitter (Medium, acknowledged)

**Description.** With broadcasters off, the user's public wallet sends the private-swap
transaction and pays its gas, so that wallet is visibly connected to the swap. The proof still
hides which deposit paid for it.

**Status.** The Trade page says it next to the submit choice. Enabling broadcasters needs the
official fee-signer from RAILGUN; it was not found in an official source and was not guessed.

### V-05 — Test POI node by default (Low, open)

The default `VITE_RAILGUN_POI_NODES` is a community node that RAILGUN's docs describe as a test
node, and it returned HTTP 502 from the build environment. If no POI node answers, new deposits
cannot become spendable. **Fix:** set a production POI node before launch.

### V-06 — In-memory replay protection (Low, acknowledged)

Owner-signed strategy requests expire after 5 minutes; used signatures are remembered in memory.
After a restart within that window a request could be replayed once, creating a duplicate
strategy the owner had already created. Impact is a duplicate schedule within the same on-chain
limits. **Fix:** persist used signatures, or include a nonce from the store.

### V-07 — Open 0x proxy (Low, mitigated)

Anyone can request BSC quotes through `/api/0x`. Only the two allowance-holder endpoints, chain 56
and an allow-list of parameters pass; 60 quote requests per minute per IP. Set
`ALLOWED_ORIGINS` and a rate limit at the edge in production.

### V-08 — Agent can pause (Low, by design)

The agent may call `pause()` so a runner that sees something wrong can stop itself. Only the owner
can unpause. A hostile agent can therefore halt trading, never move funds.

### V-09, V-10 — Slither results (Info)

- `reentrancy-events` in `receive()`: the event is emitted after `WBNB.deposit`, a fixed, trusted
  contract set at deployment. No state is written after the call.
- `timestamp` in `setAgent`, `agentActive`, `remainingDaily`, `_consumeDaily`: used for an expiry
  and a 24-hour window, where a validator's few seconds of drift do not matter.

### V-13 — Dependence on Chainlink (Low, acknowledged)

The agent can now trade only tokens with a feed, and only while it is fresh. A wrong feed would
make the vault accept bad trades (bounded by the slippage setting) or refuse good ones; a stalled
feed stops trading. The app offers only feeds read from Chainlink's directory and checked on-chain
(`description()`, decimals, fresh answer); the owner can set others. Chainlink feeds move only past
a deviation threshold (0.1–0.2 % for these pairs), so the slippage bound should stay above that.

### V-14 — Slither: unused return values (Info)

`_price` reads `answer` and `updatedAt` from `latestRoundData` and ignores the round ids, which
Chainlink no longer recommends checking.

### V-11 — `eval` in a polyfill (Info)

`vm-browserify`, pulled in by a polyfill, contains `eval`. The production CSP has no
`unsafe-eval`, so it cannot run; the Playwright test confirms the engine starts under that CSP.

### V-12 — Same-amount warning (Info)

The Withdraw page warns when the amount matches a deposit made from this browser. It cannot see
deposits made elsewhere; users should not rely on it.

## Properties the tests check

- The agent cannot call `withdraw`, `withdrawBNB`, `configureToken`, `setMaxSlippageBps`,
  `setPriceFeed`, `setAgent`, `unpause`, or transfer ownership.
- Swaps below the Chainlink price minus the slippage bound are refused, including on a real pool
  pushed off its price on a mainnet fork; missing, stale or bad feeds stop swaps.
- Swap output always reaches the vault (`MockRouter.lastRecipient`, fork test balance).
- Owner withdrawals work while paused; `renounceOwnership` is disabled.
- Expired and revoked agents are refused; per-trade and daily limits hold; paths with repeated or
  non-allowed tokens are refused; the router approval returns to zero.
- A re-entrant token cannot re-enter (`ReentrancyGuardReentrantCall`).
- The factory's fee cap (0.5 %) holds and fee changes apply only to new vaults.
- The server refuses strategy requests that are expired, on a chain not enabled, not signed by the
  claimed owner, or from someone who is not the vault's on-chain owner.
- The browser derives the same 0zk address from the same signature after storage is cleared, and
  signs nothing but the derivation message.

## Still recommended before real money goes in at scale

1. An independent audit by a firm that has reviewed DeFi vaults.
2. Fuzz and invariant tests (Foundry/Echidna).
3. A bug bounty and a staged cap on deposits.

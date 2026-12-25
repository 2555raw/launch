# VEILORA — Internal security review

> **This is an internal review, not an independent audit.** It was written by the same team
> (an AI coding assistant working for the project owner) that wrote the code. No external firm
> has reviewed VEILORA. Until one does, the agent vault runs only on BSC Testnet, and no
> VEILORA contract should hold real funds.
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
2. Unit tests (Hardhat, 26 tests) for each rule, including a re-entrant token, expired and revoked
   agents, path loops, slippage and daily limits. Coverage: 100 % lines and functions, 88 % branches.
3. A fork test against the real PancakeSwap V2 router on BSC mainnet state: 0.5 WBNB → USDT
   through `agentSwap`, then a failed withdrawal attempt by the agent.
4. Static analysis: **Slither** (81 detectors, excluding informational): 5 results, all reviewed below.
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
| V-01 | High | Slippage floor uses the pool's spot price, which a malicious agent can move | Open — blocks mainnet |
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

### V-01 — Slippage floor uses the pool's spot price (High, open)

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

**Fix (needed before mainnet).** Check the price against a source the agent cannot move in the
same block — a Chainlink feed, or a PancakeSwap V3 TWAP — and keep the spot check as a second
bound. Until then: only appoint an agent you control, keep `maxTrade` and `maxDaily` small, and
stay on testnet.

### V-02 — One runner key for many vaults (Medium, open)

**Description.** The hosted runner uses one key (`VEILORA_AGENT_KEY`) for every vault whose
owner appointed it. If the server is compromised, that key is too, and with V-01 it could extract
value from each vault up to its limits.

**Impact.** Bounded per vault by its limits and expiry; owners can `revokeAgent` or `pause` at once.

**Fix.** Short agent expiries (the UI defaults to 7 days); keep the key in a KMS/HSM or a separate
signer process; after V-01 is fixed, a stolen key can only trade within the slippage bound.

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

### V-11 — `eval` in a polyfill (Info)

`vm-browserify`, pulled in by a polyfill, contains `eval`. The production CSP has no
`unsafe-eval`, so it cannot run; the Playwright test confirms the engine starts under that CSP.

### V-12 — Same-amount warning (Info)

The Withdraw page warns when the amount matches a deposit made from this browser. It cannot see
deposits made elsewhere; users should not rely on it.

## Properties the tests check

- The agent cannot call `withdraw`, `withdrawBNB`, `configureToken`, `setMaxSlippageBps`,
  `setAgent`, `unpause`, or transfer ownership.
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

## Before any mainnet deployment of the agent vault

1. Fix V-01 and re-test.
2. An independent audit by a firm that has reviewed DeFi vaults.
3. Fuzz and invariant tests (Foundry/Echidna).
4. A bug bounty and a staged cap on deposits.

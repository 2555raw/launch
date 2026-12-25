# Architecture

```
 Browser                                   Server (Node)                 BNB Smart Chain
 ───────                                   ─────────────                 ───────────────
 React app ── wagmi/viem ──────────────────────────────────────────────▶ RPC (public nodes)
   │
   ├─ RAILGUN engine (wallet SDK)
   │    LevelDB in IndexedDB, Groth16 prover (snarkjs, WASM)
   │    ├─ merkle scan ───────────────────────────────────────────────▶ RAILGUN indexer / RPC
   │    ├─ POI ───────────────────────────────────────────────────────▶ POI aggregator node
   │    └─ cookbook 0x recipe ── /api/0x/* ──▶ 0x proxy (key) ────────▶ api.0x.org
   │
   ├─ Activity ─────────────── /api/history ─▶ Etherscan v2 (key) ───▶ (BscScan data)
   └─ Agent page ──────────── /api/agent/* ─▶ strategies + runner ───▶ AgentVault.agentSwap
                                                                          (BNB Smart Chain)
```

## Privacy layer: RAILGUN, not a home-made mixer

VEILORA adds **no cryptography of its own**. Every private step is RAILGUN's audited contracts
and its official SDK (`@railgun-community/wallet`, `shared-models`, `cookbook`):

| Item | Value (BNB Chain, from `shared-models`, code checked on-chain) |
|---|---|
| RAILGUN proxy | `0x590162bf4b50f6576a459b75309ee21d92178a10` |
| Relay Adapt | `0xF82d00fC51F730F42A00F85E74895a2849ffF2Dd` |
| Shield / unshield fee | read live from the proxy (`shieldFee()`, `unshieldFee()`): 25 / 25 bps when checked |

RAILGUN has **no BNB Chain testnet** (its testnets are Sepolia and Amoy), so the private flows can
only run on BSC mainnet.

### Private account

1. The user's wallet signs a fixed message (`app/src/railgun/account.ts`).
2. `entropy = keccak256(signature ‖ "veilora:entropy")` → BIP-39 mnemonic → RAILGUN wallet.
3. `encryptionKey = keccak256(signature ‖ "veilora:encryption")` encrypts the wallet in the browser's
   database and is kept in memory only.
4. The first time, the wallet signs twice and both signatures must match: wallets that sign
   non-deterministically (rare) would otherwise lose the account. RFC 6979 makes standard ECDSA
   wallets deterministic.

The same wallet on another device recreates the same account. The mnemonic never exists outside
that derivation and is never shown, stored as plain text, or sent.

### Private swap

`ZeroXV2SwapRecipe` (RAILGUN cookbook) builds: unshield to Relay Adapt → approve and call 0x →
shield the output. The app proves it with `generateCrossContractCallsProof` and submits the
transaction. The 0x request goes through `/api/0x`, so the 0x key stays on the server; the server
passes only the two 0x endpoints the recipe uses, only for chain 56, only with known parameters.

### Submission

RAILGUN broadcasters (relayers) would hide the submitting address. They are **off**: using them
needs the official broadcaster fee-signer address, which was not found in an official source and
is not invented here. Until then the user submits from their own wallet, and the app says so.

## Agent vault (public, BNB Smart Chain)

`AgentVault` is a contract owned by one user. An agent address (the server's runner, or any
address the owner chooses) may call **only** `agentSwap` and `pause`:

- the router is immutable, the swap output goes to the vault, the recipient is not a parameter;
- tokens must be allowed; each has a per-trade and a rolling 24-hour limit;
- `minAmountOut` must be within the owner's slippage bound of the router's quote **and** of the value
  at Chainlink TOKEN / USD prices the owner chose (`setPriceFeed`), so a pool pushed off its price
  in the same block makes the swap revert;
- the agent's permission has an expiry and can be revoked at any time;
- withdrawals, limits and unpausing are owner-only, and work while paused.

The runner signs nothing but `agentSwap`. Strategies are stored only after the vault owner signs
the request and the server reads `owner()` on-chain. It simulates every swap before sending it.

## Server

Plain Node (no framework), `server/src`:

| Route | Does | Needs |
|---|---|---|
| `GET /api/health` | which features are on | — |
| `GET /api/0x/{railgun,public}/api/swap/allowance-holder/{price,quote}` | 0x v2 proxy | `ZEROX_API_KEY` |
| `GET /api/history?chainId=56\|97&address=` | public tx list, Etherscan v2 | `ETHERSCAN_API_KEY` |
| `GET /api/agent/status?vault=` | runner address, strategies | `VEILORA_AGENT_KEY` |
| `POST /api/agent/strategies` | create / delete, owner-signed | `VEILORA_AGENT_KEY` |
| everything else | the built app, strict CSP | `STATIC_DIR` |

A feature without its key answers `configured: false`; nothing is faked.

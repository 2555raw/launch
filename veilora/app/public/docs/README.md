# VEILORA

A private trading terminal on BNB Smart Chain, built on the **RAILGUN** privacy system.

- **In**: deposit (shield) BNB or BEP-20 tokens into RAILGUN's zero-knowledge pool.
- **Inside**: swap privately. A Groth16 proof spends your private balance through RAILGUN's
  Relay Adapt contract, swaps on 0x, and shields the result back into the pool.
- **Out**: withdraw (unshield) to any address.
- **Agent**: a separate, *public* vault on BNB Smart Chain where an automated agent can swap within
  limits you set on-chain, checked against Chainlink prices, and can never withdraw.
- Interface in English, 简体中文 and Español.

## What is private and what is not

| Public on BNB Smart Chain | Protected by zero-knowledge proofs |
|---|---|
| Address and amount of every deposit | Which deposit paid for which swap or withdrawal |
| Address and amount of every withdrawal | Your private balance and its history |
| That a private swap happened, its tokens and size | Who you transfer to inside the pool |
| The sender of a transaction you submit from your own wallet | |

VEILORA does not give anonymity. Timing and amounts can link a deposit to a withdrawal. The
proofs rely on elliptic curves: **this is not post-quantum cryptography.**

## Status — what is tested and what is not

| Part | State | Evidence |
|---|---|---|
| AgentVault + factory (Solidity) | Unit tested, fork tested | 30 Hardhat tests; 100 % line coverage; on a BSC mainnet fork: a swap on real PancakeSwap and a refused swap into a pool pushed off the real Chainlink price |
| Static analysis | Run | Slither: 7 low/informational results, none open (see SECURITY.md) |
| RAILGUN engine in the browser | Tested | Starts on BNB Chain under the production CSP, reads fees on-chain (Playwright) |
| Private account derivation | Tested | Same wallet signature → same 0zk address after storage is cleared (Playwright) |
| Shield / private swap / unshield | **Built, not sent** | Needs real BNB on mainnet; RAILGUN has no BSC testnet |
| 0x quotes | **Built, not tested live** | Needs a 0x API key on the server |
| Activity history | **Built, not tested live** | Needs an Etherscan API key on the server |
| Agent vault on mainnet | **Not deployed** | You deploy it with your own key (DEPLOY.md) |
| Agent runner | Unit tested; **not run on-chain** | Needs a deployed factory and a funded agent key |
| Broadcasters (relayers) | **Disabled** | The official fee-signer key was not verified; you submit with your own wallet |
| Independent audit | **None** | SECURITY.md is an internal review only |

## Layout

```
veilora/
  app/        React + Vite front end (wagmi, viem, RAILGUN wallet SDK)
  server/     Node API: 0x and BscScan proxies, agent runner, static hosting with CSP
  contracts/  AgentVault and AgentVaultFactory (Hardhat, OpenZeppelin 5)
  docs/       This folder
```

- [ARCHITECTURE.md](ARCHITECTURE.md): how the pieces fit, and why.
- [SECURITY.md](SECURITY.md): internal security review and its findings.
- [DEPLOY.md](DEPLOY.md): run it locally, deploy the agent factory, go to production.

## Never

VEILORA never asks for a seed phrase or a private key. The private account comes from a
signature in your own wallet, inside your browser. The server never sees it.

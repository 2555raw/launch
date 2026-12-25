# Deploy guide

## What you need to provide

| Item | Where it goes | Why |
|---|---|---|
| WalletConnect project ID ([cloud.reown.com](https://cloud.reown.com)) | `app/.env` `VITE_WALLETCONNECT_PROJECT_ID` | Mobile wallets. Without it only browser wallets appear. |
| 0x API key ([0x.org](https://0x.org)) | server `ZEROX_API_KEY` | Private swap quotes |
| Etherscan API key (v2, covers BscScan) | server `ETHERSCAN_API_KEY` | Activity page |
| A production RAILGUN POI node URL | `app/.env` `VITE_RAILGUN_POI_NODES` | New deposits become spendable |
| A little BNB in a deployer wallet you control | your machine only | Deploying the factory (gas) |
| A new key for the agent runner, holding only gas BNB | server `VEILORA_AGENT_KEY` | The hosted agent |

Never commit any of them. The `VITE_*` values are public by nature (they end up in the browser).

## 1. Run locally

Node 22.18 or later.

```bash
cd veilora/server && npm install && npm start
```

```bash
cd veilora/app && npm install && npm run dev
```

Open http://localhost:5173. The dev server proxies `/api` to the server on port 8787.

## 2. Tests

```bash
cd veilora/contracts && npm install && npm test
```

```bash
cd veilora/contracts && npm run test:fork
```

```bash
cd veilora/server && npm test
```

```bash
cd veilora/app && npm test && npm run build && npm run test:e2e
```

## 3. Deploy the agent vault factory to BNB Smart Chain

This puts a contract with no independent audit on mainnet (SECURITY.md). The script refuses
chain 56 unless you set `VEILORA_ALLOW_MAINNET=yes`, so that the choice is explicit. Run it on your
own machine; never paste the deployer key into a chat or commit it.

```bash
cd veilora/contracts && VEILORA_ALLOW_MAINNET=yes VEILORA_DEPLOYER_KEY=0x... npx hardhat run scripts/deploy.js --network bsc
```

Optional: `VEILORA_ADMIN` (default: the deployer), `VEILORA_FEE_RECIPIENT` and `VEILORA_FEE_BPS`
(default 0, at most 50). The script checks the PancakeSwap router's `WETH()` before deploying, writes
`deployments/56.json`. Verify on BscScan:

```bash
cd veilora/contracts && ETHERSCAN_API_KEY=... npx hardhat verify --network bsc <factory> <admin> <router> <feeRecipient> <feeBps>
```

Put the factory address in `app/.env` as `VITE_AGENT_FACTORY_56`, then rebuild the app. In the app,
each vault owner allows tokens, sets limits and presses **Use Chainlink** per token: without a
price feed the agent cannot trade a token.

## 4. Production

```bash
cd veilora/app && npm ci && npm run build
```

```bash
cd veilora/server && npm ci && STATIC_DIR=../app/dist PORT=8787 ZEROX_API_KEY=... ETHERSCAN_API_KEY=... npm start
```

Put it behind HTTPS (a reverse proxy or a platform such as Railway or Fly). Set
`TRUST_PROXY=yes` only behind a proxy you control, so rate limits see real client IPs, and
`ALLOWED_ORIGINS` if the app is served from another origin. Keep `DATA_DIR` on a persistent volume
(it holds agent strategies).

Server variables: `PORT`, `HOST`, `STATIC_DIR`, `DATA_DIR`, `ZEROX_API_KEY`, `ETHERSCAN_API_KEY`,
`VEILORA_AGENT_KEY`, `AGENT_CHAINS` (default `56`), `BSC_RPC`, `BSC_TESTNET_RPC`,
`RUNNER_INTERVAL_MS`, `ALLOWED_ORIGINS`, `TRUST_PROXY`.

## Checklist before telling anyone to use it

- [ ] A production POI node is configured and answering.
- [ ] One small real shield → private swap → unshield on mainnet, with the hashes recorded.
- [ ] 0x quotes work through `/api/0x` (the Trade page shows a quote).
- [ ] The agent factory is deployed and verified on BNB Smart Chain; one small runner swap is recorded.
- [ ] An independent audit before inviting other people's money into agent vaults.

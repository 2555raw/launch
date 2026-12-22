# Xenetra 先拓

Long, short and launch on BNB Chain.

- **Markets** (`/markets`, `/trade/:ticker`): perpetual contracts on Chinese and US companies through Aster's order book, funded with USDT. A browser-held key, authorised once by the wallet, places orders and cannot withdraw.
- **Launchpad** (`/launch`): tokens created on Flap in one transaction, each with an ML-DSA-65 certificate and a checker; each token has its own page (`/token/:address`) with its contract address and chart.
- **Buy shares** (`/shares`): Ondo Global Markets share tokens on BNB Chain, bought with USDT on PancakeSwap.
- **Trade receipts**: every fill is signed with the wallet's ML-DSA-65 key, linked to the wallet once, and checkable at `/launch#verify`.
- **Live buys**: a strip of the latest buys across all markets on every page, from Aster's public trades.

Xenetra deploys no contracts and has no backend beyond a static server.

    npm ci
    npm run dev
    npm run build && npm start

On Railway, set the service's root directory to `fuller`. Step-by-step launch notes, in Spanish: [LAUNCH.md](LAUNCH.md).

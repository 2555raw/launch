# Fuller 富乐

Long, short and launch on BNB Chain.

- **Markets** (`/markets`, `/trade/:ticker`): perpetual contracts on Chinese and US companies through Aster's order book, funded with USDT. A browser-held key, authorised once by the wallet, places orders and cannot withdraw.
- **Launchpad** (`/launch`): tokens created on Flap in one transaction, each with an ML-DSA-65 certificate and a checker.

Fuller deploys no contracts and has no backend beyond a static server.

    npm ci
    npm run dev
    npm run build && npm start

On Railway, set the service's root directory to `fuller`.

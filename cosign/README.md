# Cosign

The getcosign.xyz design in pink, cream and sky blue. Vite, React and TypeScript, with a small Node server.

```bash
npm install
npm run build
npm start        # http://localhost:8080
```

- `src/brand.ts`: name and X link. The title and icon are in `index.html` and `public/favicon.svg`.
- `src/palette.ts` and the `.css` files: colors. The palette comes from the pink clouds and sky banner.
- `src/data.json`: people, weights, price history and token addresses.
- `contracts.json`: the contracts that purchases go to. These are Cosign's own live contracts. Without `desk`, the site says that buying isn't open.
- `server.mjs`: serves the site, live prices (from KyberSwap) and read-only chain calls. `PORT` and `RPC_URL` can be set.
- The notice that a basket's stocks are about to change never shows, because `/api/prices` always sends `changing: null`.

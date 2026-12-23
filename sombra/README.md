# Sombra

A private-leaning launchpad for coins that trade in ZEC on Solana.

- **Burner wallet** made in the browser, signs without pop-ups, exportable, burnable.
- **Zcash in and out** through NEAR Intents 1Click: one-time deposit addresses both ways, confidential settlement when `NEAR_INTENTS_JWT` is set.
- **Launch, buy and sell** on Raydium LaunchLab, paired with ZEC (`A7bdiYdS5GjqGFtxf17ppRHtDKPkkRqbKtR27dxvQXaS`), graduation at 12 ZEC into a Raydium CPMM pool.
- **No third-party requests from the page**: Solana RPC (`/api/rpc`), Raydium (`/api/raydium`, `/api/history`), NEAR Intents (`/api/intents/*`) and coin images (`/api/img`) all go through the server. The only exception is the Terminal (Jupiter), which loads only when the user asks.

Solana is public. Sombra breaks the link between a user's own wallet and their trades; it does not hide the trades.

## Stack

Next.js 15 (App Router), React 19, `@solana/web3.js`, Solana wallet adapter, `@raydium-io/raydium-sdk-v2`, NEAR Intents 1Click API.

## Run it

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Go live

1. **Create the platform** (so the 1% fee reaches you). Use a dedicated wallet with ~0.05 SOL:
   ```bash
   ADMIN_KEYPAIR=./admin-keypair.json RPC_URL=https://your-rpc node scripts/create-platform.mjs
   ADMIN_KEYPAIR=./admin-keypair.json RPC_URL=https://your-rpc node scripts/create-platform.mjs --send
   ```
   Put the printed ID in `NEXT_PUBLIC_PLATFORM_ID`. Until then the site runs in preview mode on Raydium's default platform.
2. **Set the variables** in Railway (see `.env.example`): `NEXT_PUBLIC_PLATFORM_ID`, `RPC_URL` (a paid RPC), optionally `PINATA_JWT`, `NEAR_INTENTS_JWT`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_TOKEN_MINT`.
3. **Deploy**: Railway service with Root Directory `/sombra`; Railpack builds it and `railway.json` sets the start command.

## Rename

Brand name, ticker and tagline live in `lib/config.ts` (`BRAND`, `TICKER`, `TAGLINE`, `X_HANDLE`). The fee split shown on the site is in the same file and must match what `scripts/create-platform.mjs` sets.

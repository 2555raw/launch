# Hollow — private token launches on BNB Chain

Static site, no build step. Serve the folder (`python3 -m http.server`) or deploy it as-is.

- `#/swap` — live PancakeSwap V2 quotes and swaps, signed by the user's wallet (BNB, USDT, USDC, CAKE, ETH, BTCB, or any pasted token).
- `#/launch` — a one-time key made in the browser deploys `contracts/HollowToken.sol` (fixed supply, no owner/mint/tax), adds liquidity on PancakeSwap V2, optionally burns the LP, makes a first buy and sends leftovers to an address.
- `#/launches` — launches from this browser plus watched tokens, with live prices.
- Network pill switches BNB Chain / BNB Testnet. Language: English (default) / 中文.

`assets/token-artifact.js` is the compiled contract (solc 0.8.24, optimizer 200, evm paris).

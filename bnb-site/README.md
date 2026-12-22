# Ysley

Swap any token on Elysium, send HYPE or USDC, and trade perps on Hyperliquid, from one screen and your own wallet.

![How Ysley works](ysley-how-it-works.png)

## What it does

- **Swap and buy** any token on Elysium. Routes come from KyberSwap's aggregator, every swap is simulated on mainnet
  before your wallet signs, and approvals are for the exact amount only.
- **Send** HYPE or USDC to any address on Elysium.
- **Perps on Hyperliquid**: market and limit orders, take profit and stop loss, from your own Hyperliquid account.
  Your wallet approves a trading key once; the key stays in your browser and can trade but cannot withdraw.

Ysley never holds funds and adds no fee.

## Architecture

![Ysley architecture](ysley-architecture.png)

## How the Hyperliquid signing is checked

`hl.js` builds and signs Hyperliquid requests. `tools/hl-check` compares it with the official Python SDK, byte for byte:

    pip install hyperliquid-python-sdk
    python3 tools/hl-check/ref.py > tools/hl-check/ref.json
    node tools/hl-check/test.js

## Links

- Website: [ysley.xyz](https://ysley.xyz)
- X: [@YsleyApp](https://x.com/YsleyApp)
- GitHub: [YsleyApp/Ysley](https://github.com/YsleyApp/Ysley)
- Contact: YsleyApp@outlook.com

# quanta-key

A private swap key that lives on your computer. It is stored encrypted (password + scrypt) in `~/.quanta/key.json`, never leaves the machine, and swaps on PancakeSwap V2/V3 (BNB Chain) by itself, so your own wallet never shows up in the trade.

```
npm install -g quanta-key
quanta-key init
quanta-key fund --wait
quanta-key swap 0.1 BNB USDT
```

Commands: `init`, `import [key|file]`, `fund [--wait]`, `balance [tokens…]`, `quote <amt> <from> <to>`, `swap <amt> <from> <to> [--to 0x…] [--slippage 1] [--yes]`, `withdraw <BNB|token> <0x…>`, `export`.

Env: `QUANTA_HOME` (key folder), `QUANTA_RPC` (custom RPC).

## Publish

```
cd hollow-cli
npm login
npm publish
```

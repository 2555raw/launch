# Spare — site

Landing page for **Spare**, an onchain GPU cloud on BNB Chain with two sides: rent GPUs by the
second or buy outputs from ready models, and connect your own idle GPU to run jobs and get paid
in USDT. The page is in Chinese only. English text still sits in `data-en` attributes, and
`const lang` in app.js would switch it back, but there is no button for it.

The layout, spacing and motion follow texel.run (Geist type, the gray ramp, the foil gradient, the
floating bar, the tabbed demo, the dark bento sections and their notched seams). The "idle to
earning" steps and the idle-hours planner come from idlex.network. Brand, copy and artwork are
Spare's own.

No build step, no dependencies. Plain HTML, CSS and vanilla JS.

## Structure

```
index.html   the whole page; every translatable element carries its English text in data-en
styles.css   design tokens, layout, dark sections, responsive rules
app.js       language switch, menus, tabbed demo, bento animations, four-step player,
             idle planner, post-quantum demo, wallet modal, FAQ
assets/      mark.svg (favicon)
```

## What is real and what is simulated

- Every price, balance, job count and log on the page is a local simulation. The footer says so.
- **Connect wallet** asks an injected wallet (MetaMask, Trust Wallet, Binance Wallet) for its
  address with `eth_requestAccounts` and reads the chain ID. It never signs or sends anything.
  WalletConnect needs a project ID before it can work.
- The post-quantum section reports BNB Chain's own announcements: the Hooke hard fork on the
  Chapel testnet (21 Dec 2026) with ML-DSA-65 and SLH-DSA-SHA2-128s verifiers (BEP-736), the
  BEP-713 roadmap, and post-quantum ERC-4337 wallet transfers on BSC Testnet. The transfer
  form is a simulation and creates no account or transaction.
- `$SPARE` has no contract; the address box says so.

## Run it

```bash
python3 -m http.server 8000     # then open http://localhost:8000
```

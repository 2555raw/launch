# Pick a stock. Pair a token. Wait for the pear to ripen.

*Introducing Pearity, a post-quantum launchpad on BNB Chain where every token is paired with a Chinese stock.*

---

## The idea

Most launchpads pair every new token with the same thing: BNB. Pearity pairs yours with a company.

Alibaba, Tencent, JD.com, Baidu, PDD, NetEase, Bilibili, Li Auto, NIO, Trip.com, Futu and MiniMax already trade on BNB Chain as on-chain stock tokens, issued by Ondo, bStocks and xStocks. On Pearity you pick one of those twelve, give your token a name and a ticker, and launch. Your token gets its own PancakeSwap V3 pool against that stock, in one transaction.

One stock. One token. One signature.

## How a launch works

1. **Pick a stock.** Choose one of the twelve stock tokens. Only verified addresses are accepted: the list lives on-chain, so a lookalike "TENCENT" token can't be used.
2. **Pair a token.** Pearity creates your token, 1,000,000,000 supply, with no owner, no minting, no tax and no blacklist.
3. **Sign it.** Your browser makes a fresh ML-DSA-44 key and signs the launch with it (more on that below).
4. **Launch.** The whole supply goes into a PancakeSwap V3 pool against the stock you picked, starting at a market cap of around $5,000. If you want, you buy first in the same transaction, so nobody can get in before you.

## What makes it different

**Liquidity is locked forever.** The liquidity position stays inside the launchpad contract. There is no function that removes it or moves it, for anyone, including us.

**The launch liquidity never sells below the launch price.** The supply sits in the pool from the launch price upward, so the pool can't be drained below where it started.

**Creators earn.** Every trade pays a 1% pool fee. Half of what the position earns goes to the creator, half to the Pearity treasury, paid in both the token and the stock. Anyone can trigger the payout.

**Post-quantum signatures.** Every launch carries an ML-DSA-44 public key and signature (NIST FIPS 204, the lattice-based standard built to resist quantum computers). They are recorded on-chain, bound to the chain, the contract, the creator and every launch parameter, so a signature can't be reused for another launch. To be precise: the contract checks their size and stores them; the signature itself is verified off-chain, in your browser and with an open-source tool, because verifying lattice signatures inside the EVM would cost millions of gas. You keep the key, and with it you can prove you made the launch.

## Costs

- Launch fee: 0.005 BNB
- Gas: roughly 0.0006 BNB per launch
- Pool fee on trades: 1%

## $PEARITY

The $PEARITY token is ripening. It launches on Flap, and its contract address will be posted only on pearity.xyz and by @Pearitybnb. We will never DM you an address or ask for your keys. Copies with similar names appear after every launch: check the address character by character.

## Be careful

We'd rather say this plainly:

- The contracts have been reviewed internally and tested against a fork of BNB Chain mainnet, with the real PancakeSwap V3 and the real stock tokens. **They have not had an external audit.** The review is public in the repository.
- Some stock tokens have very little liquidity of their own. Selling a token paired with one of them gets you a stock token that can be hard to sell. The site warns you before you launch.
- Stock token issuers can pause or freeze their tokens. If that happens, that pair stops trading, and that is outside Pearity's control. Stock tokens are not offered to US persons.
- Launched tokens are memecoins. They promise nothing. Only use money you can afford to lose.

## Soon

Pick a stock. Pair a token. Wait for the pear to ripen.

🍐 pearity.xyz · @Pearitybnb

---

**中文简介**

配瑞（Pearity）是 BNB Chain 上的抗量子签名发射平台。选一只中国股票（阿里巴巴、腾讯、京东、百度等十二只链上股票代币），给你的代币起名，一键发射。代币直接在 PancakeSwap V3 上与这只股票配对，流动性永久锁定，创作者获得一半的池子手续费，每次发射都附带 ML-DSA-44 抗量子签名并记录在链上。合约尚未经过外部审计，请只用你能承受损失的资金。

选一只股票。配一个代币。等梨成熟。 $PEARITY 即将发射。

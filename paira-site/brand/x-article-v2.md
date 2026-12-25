# Pearity: pick a stock, pair a token, wait for the pear to ripen

Every week thousands of tokens launch on BNB Chain. Almost all of them are paired with the same asset, their liquidity can disappear overnight, and nobody can prove who launched them. Pearity is a launchpad built to fix those three things.

## Problem one: every token is paired with the same thing

On almost every launchpad, a new token is paired with BNB. Ten thousand tokens, one counterpart.

Meanwhile, some of the biggest companies in the world now trade on BNB Chain as tokens: Alibaba, Tencent, JD.com, Baidu, PDD, NetEase and more, issued by Ondo, bStocks and xStocks. Nobody can launch a token against them. If you believe in Chinese tech, there is no way to say it with a launch.

## Problem two: liquidity can be pulled

A token's pool is only as safe as whoever controls the liquidity. On many launches the creator can remove it, or the launchpad's admin can move it. Buyers find out when the chart goes to zero.

"Locked" often means locked for a while, or locked by a contract that someone can still upgrade.

## Problem three: nobody can prove who launched what

A copy of a token can appear minutes after the original, with the same name and the same logo. A wallet address says nothing about who is behind it, and the ECDSA signatures that secure today's wallets are exactly what a large enough quantum computer would break.

In the end, buyers can't tell the real launch from the copy, and creators have no lasting way to prove a launch was theirs.

## Pearity's answer

Four features, for three problems.

**Pair with a stock**
Pick one of twelve Chinese stock tokens on BNB Chain and your token gets its own PancakeSwap V3 pool against it, in a single transaction. Only verified issuer addresses are accepted, and the list is kept on-chain, so lookalike stock tokens can't be used.

**Liquidity locked forever**
The whole supply, 1,000,000,000 tokens, goes into the pool from the launch price upward. The liquidity position stays inside the launchpad contract, and there is no function that removes it or moves it: not for the creator, not for us. The launch liquidity never sells below the launch price.

**Creators earn**
Every trade pays a 1% pool fee. Half of what the position earns goes to the creator and half to the treasury, in both the token and the stock. Anyone can trigger the payout; nobody can redirect the creator's half.

**Post-quantum signed**
Every launch is signed with a fresh ML-DSA-44 key (NIST FIPS 204, built to resist quantum computers). The public key and signature are recorded on-chain and bound to the chain, the contract, the creator and every launch parameter, so they can't be reused. The signature is verified off-chain, in your browser and with an open-source tool, because checking it inside the EVM would cost millions of gas. Keep the key and you can always prove the launch was yours.

## Why now

Stocks are moving on-chain. Ondo, bStocks and xStocks already issue tokenized versions of Chinese companies on BNB Chain, and anyone with a wallet can hold them.

But these stock tokens sit apart from the rest of the chain's culture. Launches happen in one place, stock tokens in another. Pearity puts them together: every new token is backed by a pool against a real company.

## What Pearity stands by

- **Only real stock tokens.** No synthetic assets. You can only pair with tokens issued on BNB Chain by their issuer, from an on-chain allowlist.
- **Liquidity warnings first.** If a stock token has no pool with real liquidity, or very little, the launch page says so before you launch.
- **No admin over launched tokens.** The owner can only change what future launches pair with and pay. Nothing touches an existing token, pool or position.
- **Non-custodial.** Pearity never sees your private keys. Every action is confirmed in your own wallet.
- **Everything is verifiable.** Contracts, launches and fee payouts are on BscScan; every signature can be checked by anyone.
- **Honest about risk.** The contracts were reviewed internally and tested against a fork of BNB Chain mainnet, but they have not had an external audit. Launched tokens promise nothing; only use what you can afford to lose.

## One stock. One token. One signature.

Believe in a Chinese company? Launch a token paired with it.

$PEARITY launching soon.

Website: pearity.xyz
X: @Pearitybnb

---
---

# 配瑞：选一只股票，配一个代币，等梨成熟

BNB Chain 上每周都有成千上万个代币发射。它们几乎都与同一种资产配对，流动性可能一夜之间消失，而且没有人能证明是谁发射的。配瑞（Pearity）就是为了解决这三个问题而建的发射平台。

## 问题一：所有代币都配对同一种资产

几乎在所有发射平台上，新代币都与 BNB 配对。一万个代币，同一个交易对。

与此同时，世界上一些最大的公司已经以代币的形式在 BNB Chain 上交易：阿里巴巴、腾讯、京东、百度、拼多多、网易等，由 Ondo、bStocks 和 xStocks 发行。但没有人能用它们来发射代币。你看好中国科技，却无法用一次发射表达出来。

## 问题二：流动性可以被撤走

一个代币的池子，安全程度取决于谁控制它的流动性。很多发射中，创作者可以撤走流动性，或者平台管理员可以转移它。买家往往在图表归零时才发现。

“已锁定”常常只是锁定一段时间，或者锁在一个仍然可以被升级的合约里。

## 问题三：没有人能证明谁发射了什么

原版代币发射几分钟后，就可能出现同名同图标的仿冒币。钱包地址说明不了背后是谁，而保护今天钱包的 ECDSA 签名，恰恰是足够强大的量子计算机能够破解的。

最后，买家分不清真假发射，创作者也没有长久的方式证明这次发射属于自己。

## 配瑞的答案

四个功能，对应解决这三个问题。

**与股票配对**
从 BNB Chain 上的十二只中国股票代币中选一只，你的代币会在一笔交易内获得与它配对的 PancakeSwap V3 池子。只接受经过核实的发行方地址，名单保存在链上，仿冒的股票代币无法使用。

**流动性永久锁定**
全部供应量 10 亿枚代币，从发射价格往上放入池子。流动性仓位留在发射平台合约内，没有任何函数可以撤走或转移它：创作者不行，我们也不行。发射流动性永远不会低于发射价格卖出。

**创作者获得收益**
每笔交易支付 1% 的池子手续费。仓位赚到的手续费一半归创作者，一半归金库，以代币和股票代币两种形式支付。任何人都可以触发结算，没有人能改变创作者那一半的去向。

**抗量子签名**
每次发射都用一把全新的 ML-DSA-44 密钥签名（NIST FIPS 204 标准，专为抵抗量子计算机设计）。公钥和签名记录在链上，并与链、合约、创作者和所有发射参数绑定，无法被重复使用。签名在链下验证，在你的浏览器里或用开源工具即可完成，因为在 EVM 内验证需要数百万 gas。保管好密钥，你就能随时证明这次发射是你的。

## 为什么是现在

股票正在走向链上。Ondo、bStocks 和 xStocks 已经在 BNB Chain 上发行了中国公司的代币化版本，任何有钱包的人都可以持有。

但这些股票代币与链上的发射文化是分开的。发射在一个地方，股票代币在另一个地方。配瑞把它们放到一起：每个新代币背后，都是一个与真实公司配对的池子。

## 配瑞坚持的原则

- **只用真实的股票代币。** 不提供任何合成资产。只能与发行方在 BNB Chain 上发行、并列入链上白名单的代币配对。
- **先提示流动性。** 如果某只股票代币没有真正有流动性的池子，或者流动性很少，发射页面会在发射前提示你。
- **对已发射的代币没有管理权限。** 所有者只能修改未来发射的配对和费用，无法触碰任何已存在的代币、池子或仓位。
- **不托管资产。** 配瑞不接触你的私钥，所有操作都在你自己的钱包中确认。
- **一切可查。** 合约、发射和手续费结算都可以在 BscScan 上查证，每个签名任何人都能验证。
- **如实说明风险。** 合约经过内部审查，并在 BNB Chain 主网分叉上测试过，但尚未经过外部审计。发射的代币不承诺任何价值，请只用你能承受损失的资金。

## 一只股票，一个代币，一个签名

看好一家中国公司？就发射一个与它配对的代币。

$PEARITY 即将发射。

官网：pearity.xyz
X：@Pearitybnb

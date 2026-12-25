// PancakeSwap V2 routers, checked on-chain: router.WETH() returns the WBNB below.
module.exports = {
  56: {
    name: "BNB Smart Chain",
    router: "0x10ED43C718714eb63d5aA57B78B54704E256024E",
    wbnb: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
    explorer: "https://bscscan.com",
    // Chainlink TOKEN / USD feed proxies, from Chainlink's data directory (feeds-bsc-mainnet.json) and
    // checked on-chain: description(), 8 decimals, a fresh positive answer.
    tokens: {
      WBNB: { token: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", feed: "0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE" }, // BNB / USD
      USDT: { token: "0x55d398326f99059fF775485246999027B3197955", feed: "0xB97Ad0E74fa7d920791E90258A6E2085088b4320" }, // USDT / USD
      USDC: { token: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", feed: "0x51597f405303C4377E36123cBc172b13269EA163" }, // USDC / USD
      CAKE: { token: "0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82", feed: "0xB6064eD41d4f67e353768aA239cA86f4F73665a1" }, // CAKE / USD
      ETH: { token: "0x2170Ed0880ac9A755fd29B2688956BD959F933F8", feed: "0x9ef1B8c0E4F7dc8bF5719Ea496883DC6401d5b2e" }, // ETH / USD
      BTCB: { token: "0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c", feed: "0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf" }, // BTC / USD
    },
  },
  97: {
    name: "BNB Smart Chain Testnet",
    router: "0xD99D1c33F9fC3444f8101754aBC46c52416550D1",
    wbnb: "0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd",
    explorer: "https://testnet.bscscan.com",
  },
};

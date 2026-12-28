/**
 * Robinhood Chain (mainnet). Shared by browser and server.
 * Values checked against the live RPC: eth_chainId = 0x1237 (4663), gas in
 * ETH, USDG at the address below.
 */
export const ROBINHOOD_CHAIN = {
  id: 4663,
  hex: "0x1237",
  name: "Robinhood Chain",
  rpcUrl: "https://rpc.mainnet.chain.robinhood.com/",
  explorer: "https://robin.etherscan.io",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  logo: "/brands/robinhood-chain.svg",
  tokens: [{ symbol: "USDG", address: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168", decimals: 6 }],
} as const;

/** Params for wallet_addEthereumChain (EIP-3085). */
export const ROBINHOOD_ADD_PARAMS = {
  chainId: ROBINHOOD_CHAIN.hex,
  chainName: ROBINHOOD_CHAIN.name,
  rpcUrls: [ROBINHOOD_CHAIN.rpcUrl],
  nativeCurrency: ROBINHOOD_CHAIN.nativeCurrency,
  blockExplorerUrls: [ROBINHOOD_CHAIN.explorer],
};

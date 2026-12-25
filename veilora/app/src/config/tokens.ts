import type { SupportedChainId } from './chains';

export type Token = {
  address: `0x${string}`;
  symbol: string;
  name: string;
  decimals: number;
  /** The native coin. RAILGUN and PancakeSwap trade it as WBNB. */
  native?: boolean;
};

export const NATIVE_PLACEHOLDER = '0x0000000000000000000000000000000000000000' as const;

// Every address, symbol and decimals value below was read on-chain (symbol(), decimals()).
export const TOKENS: Record<SupportedChainId, Token[]> = {
  56: [
    { address: NATIVE_PLACEHOLDER, symbol: 'BNB', name: 'BNB', decimals: 18, native: true },
    { address: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', symbol: 'WBNB', name: 'Wrapped BNB', decimals: 18 },
    { address: '0x55d398326f99059fF775485246999027B3197955', symbol: 'USDT', name: 'Binance-Peg BSC-USD', decimals: 18 },
    { address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', symbol: 'USDC', name: 'Binance-Peg USD Coin', decimals: 18 },
    { address: '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82', symbol: 'CAKE', name: 'PancakeSwap Token', decimals: 18 },
    { address: '0x2170Ed0880ac9A755fd29B2688956BD959F933F8', symbol: 'ETH', name: 'Binance-Peg Ethereum', decimals: 18 },
    { address: '0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c', symbol: 'BTCB', name: 'Binance-Peg BTCB', decimals: 18 },
  ],
  97: [
    { address: NATIVE_PLACEHOLDER, symbol: 'tBNB', name: 'Test BNB', decimals: 18, native: true },
    { address: '0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd', symbol: 'WBNB', name: 'Wrapped BNB (testnet)', decimals: 18 },
    { address: '0x337610d27c682E347C9cD60BD4b3b107C9d34dDd', symbol: 'USDT', name: 'USDT (testnet)', decimals: 18 },
    { address: '0x78867BbEeF44f2326bF8DDd1941a4439382EF2A7', symbol: 'BUSD', name: 'BUSD (testnet)', decimals: 18 },
    { address: '0xFa60D973F7642B748046464e165A65B7323b0DEE', symbol: 'CAKE', name: 'CAKE (testnet)', decimals: 18 },
  ],
};

export const erc20Tokens = (chainId: SupportedChainId) => TOKENS[chainId].filter((t) => !t.native);
export const tokenByAddress = (chainId: SupportedChainId, a: string) =>
  TOKENS[chainId].find((t) => t.address.toLowerCase() === a.toLowerCase());

import { bsc, bscTestnet } from 'viem/chains';

export const SUPPORTED_CHAINS = [bsc, bscTestnet] as const;
export type SupportedChainId = (typeof SUPPORTED_CHAINS)[number]['id'];

export const EXPLORER: Record<SupportedChainId, string> = {
  56: 'https://bscscan.com',
  97: 'https://testnet.bscscan.com',
};

// PancakeSwap V2. Checked on-chain: router.WETH() returns this WBNB on each chain.
export const PANCAKE: Record<SupportedChainId, { router: `0x${string}`; wbnb: `0x${string}` }> = {
  56: { router: '0x10ED43C718714eb63d5aA57B78B54704E256024E', wbnb: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c' },
  97: { router: '0xD99D1c33F9fC3444f8101754aBC46c52416550D1', wbnb: '0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd' },
};

// RAILGUN runs on BNB Smart Chain mainnet only. It has no BSC testnet deployment.
export const PRIVATE_CHAIN_ID = 56 as const;

export const txUrl = (chainId: number, hash: string) => `${EXPLORER[chainId as SupportedChainId] ?? EXPLORER[56]}/tx/${hash}`;
export const addressUrl = (chainId: number, a: string) => `${EXPLORER[chainId as SupportedChainId] ?? EXPLORER[56]}/address/${a}`;

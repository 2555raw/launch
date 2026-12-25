import { parseAbi } from 'viem';

export const vaultAbi = parseAbi([
  'function owner() view returns (address)',
  'function agent() view returns (address)',
  'function agentActive() view returns (bool)',
  'function maxSlippageBps() view returns (uint256)',
  'function router() view returns (address)',
  'function tokenConfig(address) view returns (bool allowed, uint128 maxTrade, uint128 maxDaily, uint64 windowStart, uint128 spentInWindow)',
  'function remainingDaily(address) view returns (uint256)',
  'function oracleAmountOut(address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256)',
  'function agentSwap(address[] path, uint256 amountIn, uint256 minAmountOut, uint256 deadline) returns (uint256)',
]);
export const routerAbi = parseAbi(['function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)', 'function WETH() view returns (address)']);
export const erc20Abi = parseAbi(['function balanceOf(address) view returns (uint256)']);

import { createPublicClient, http, parseAbi, parseEventLogs, formatUnits, getAddress } from 'viem';
import { bsc } from 'viem/chains';
import { config } from './config.js';

export const client = createPublicClient({ chain: bsc, transport: http(config.bscRpcUrl, { timeout: 15000, retryCount: 2 }) });

// stablecoins accepted 1:1 as USD (both use 18 decimals on BNB Smart Chain, checked on chain)
export const TOKENS = {
  USDT: { address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 },
  USDC: { address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', decimals: 18 },
};
const BNB_USD_FEED = '0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE'; // Chainlink BNB / USD, 8 decimals

const erc20 = parseAbi([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'function balanceOf(address) view returns (uint256)',
  'function decimals() view returns (uint8)',
]);
const feedAbi = parseAbi(['function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)']);

export async function bnbUsd() {
  const [, answer, , updatedAt] = await client.readContract({ address: BNB_USD_FEED, abi: feedAbi, functionName: 'latestRoundData' });
  if (Date.now() / 1000 - Number(updatedAt) > 3 * 3600) throw new Error('stale BNB price');
  return Number(answer) / 1e8;
}

// Check a top-up transaction. Returns { status: 'pending' } until it has enough confirmations,
// { status: 'ok', asset, amount, usd, block } for a valid transfer from `from` to the treasury,
// or throws with a message the user can read.
export async function checkDeposit(hash, from) {
  const treasury = getAddress(config.treasury);
  const sender = getAddress(from);
  let receipt;
  try {
    receipt = await client.getTransactionReceipt({ hash });
  } catch {
    return { status: 'pending' }; // not mined yet, or the node has not seen it
  }
  if (receipt.status !== 'success') throw new Error('tx_failed');
  const head = await client.getBlockNumber();
  if (head - receipt.blockNumber + 1n < BigInt(config.confirmations)) return { status: 'pending' };

  // stablecoin transfer: a Transfer log from the sender to the treasury on one of the accepted tokens
  for (const [asset, t] of Object.entries(TOKENS)) {
    const logs = parseEventLogs({ abi: erc20, logs: receipt.logs.filter(l => l.address.toLowerCase() === t.address.toLowerCase()), eventName: 'Transfer' });
    const hits = logs.filter(l => getAddress(l.args.from) === sender && getAddress(l.args.to) === treasury);
    if (hits.length) {
      const raw = hits.reduce((s, l) => s + l.args.value, 0n);
      const amount = formatUnits(raw, t.decimals);
      return { status: 'ok', asset, amount, usd: Number(amount), block: Number(receipt.blockNumber) };
    }
  }

  // native BNB sent straight to the treasury
  const txn = await client.getTransaction({ hash });
  if (txn.to && getAddress(txn.to) === treasury && getAddress(txn.from) === sender && txn.value > 0n) {
    const amount = formatUnits(txn.value, 18);
    const price = await bnbUsd();
    return { status: 'ok', asset: 'BNB', amount, usd: Number(amount) * price, block: Number(receipt.blockNumber) };
  }
  throw new Error('not_a_deposit');
}

// $FIGXI held by a wallet, as a number of whole tokens (0 when the token is not set)
const decimalsCache = new Map();
export async function figxiBalance(address) {
  if (!config.figxiToken) return 0;
  const token = config.figxiToken;
  if (!decimalsCache.has(token)) decimalsCache.set(token, await client.readContract({ address: token, abi: erc20, functionName: 'decimals' }));
  const raw = await client.readContract({ address: token, abi: erc20, functionName: 'balanceOf', args: [address] });
  return Number(formatUnits(raw, decimalsCache.get(token)));
}

// RAILGUN's fees, read from its contract on BNB Smart Chain. Used by pages that do not start the engine.
import { createPublicClient, http, fallback, parseAbi } from 'viem';
import { bsc } from 'viem/chains';
import { env } from '../config/env';

const RAILGUN_BSC = '0x590162bf4b50f6576a459b75309ee21d92178a10' as const;
const abi = parseAbi(['function shieldFee() view returns (uint120)', 'function unshieldFee() view returns (uint120)']);

export const bscClient = createPublicClient({ chain: bsc, transport: fallback(env.bscRpc.map((u) => http(u))) });

export async function readRailgunFees(): Promise<{ shield: number; unshield: number }> {
  const [shield, unshield] = await Promise.all([
    bscClient.readContract({ address: RAILGUN_BSC, abi, functionName: 'shieldFee' }),
    bscClient.readContract({ address: RAILGUN_BSC, abi, functionName: 'unshieldFee' }),
  ]);
  return { shield: Number(shield), unshield: Number(unshield) };
}

export const bpsToPct = (bps: number, locale: string) =>
  new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(bps / 10_000);

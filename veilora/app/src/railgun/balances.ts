// Private balances, by RAILGUN bucket. Only "Spendable" can be traded or withdrawn; a fresh shield sits
// in "ShieldPending" until the Private Proof of Innocence check clears it (a waiting period set by the POI network (not fixed here)).
import { setOnBalanceUpdateCallback } from '@railgun-community/wallet';
import { RailgunWalletBalanceBucket, type RailgunBalancesEvent } from '@railgun-community/shared-models';

export type BucketBalances = Partial<Record<RailgunWalletBalanceBucket, Record<string, bigint>>>;
export { RailgunWalletBalanceBucket as Bucket };

const balances = new Map<string, BucketBalances>();
const listeners = new Set<() => void>();
let updatedAt = 0;

setOnBalanceUpdateCallback((e: RailgunBalancesEvent) => {
  const forWallet = balances.get(e.railgunWalletID) ?? {};
  const bucket: Record<string, bigint> = {};
  for (const a of e.erc20Amounts) bucket[a.tokenAddress.toLowerCase()] = a.amount;
  forWallet[e.balanceBucket] = bucket;
  balances.set(e.railgunWalletID, forWallet);
  updatedAt = Date.now();
  listeners.forEach((l) => l());
});

export const subscribeBalances = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const getBalances = (walletId: string | undefined) => (walletId ? balances.get(walletId) : undefined);
export const getBalancesUpdatedAt = () => updatedAt;

export function spendable(walletId: string | undefined, token: string): bigint {
  return getBalances(walletId)?.[RailgunWalletBalanceBucket.Spendable]?.[token.toLowerCase()] ?? 0n;
}

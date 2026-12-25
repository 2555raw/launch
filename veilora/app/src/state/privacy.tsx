// The private side of the app: the RAILGUN engine, the user's private account and its balances.
// Nothing here is loaded until the user opens the app, and nothing leaves the browser.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useConnection, useSignMessage } from 'wagmi';
import { ensureEngine, getEngineStatus, getScanProgress, subscribeEngine, type EngineStatus, type ScanProgress } from '../railgun/engine';
import { hasStoredAccount, openPrivateAccount, refreshPrivateBalances, type PrivateAccount } from '../railgun/account';
import { getBalances, subscribeBalances, type BucketBalances } from '../railgun/balances';
import { configureSwaps } from '../railgun/transact';
import { bscClient } from '../lib/railgunFees';

type Ctx = {
  engine: EngineStatus;
  scan: ScanProgress | null;
  account: PrivateAccount | null;
  balances: BucketBalances | undefined;
  known: boolean;
  open: (mode: 'new' | 'restore') => Promise<void>;
  lock: () => void;
  refresh: () => Promise<void>;
  startEngine: () => Promise<void>;
};
const PrivacyCtx = createContext<Ctx | null>(null);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const engine = useSyncExternalStore(subscribeEngine, getEngineStatus);
  const scan = useSyncExternalStore(subscribeEngine, getScanProgress);
  const { address } = useConnection();
  const { signMessageAsync } = useSignMessage();
  const [account, setAccount] = useState<PrivateAccount | null>(null);
  const balancesTick = useSyncExternalStore(subscribeBalances, () => getBalances(account?.walletId));

  // A different wallet must never see the previous one's private account.
  useEffect(() => {
    if (account && address?.toLowerCase() !== account.owner.toLowerCase()) setAccount(null);
  }, [address, account]);

  useEffect(() => {
    if (engine.state === 'ready') configureSwaps(engine.feesBps);
  }, [engine]);

  const open = useCallback(
    async (mode: 'new' | 'restore') => {
      if (!address) throw new Error('app.errors.notConnected');
      const acct = await openPrivateAccount(address, (message) => signMessageAsync({ message }), async () => Number(await bscClient.getBlockNumber()), mode);
      setAccount(acct);
      void refreshPrivateBalances(acct.walletId).catch(() => undefined);
    },
    [address, signMessageAsync],
  );

  const value = useMemo<Ctx>(
    () => ({
      engine,
      scan,
      account,
      balances: balancesTick,
      known: address ? hasStoredAccount(address) : false,
      open,
      lock: () => setAccount(null),
      refresh: async () => {
        if (account) await refreshPrivateBalances(account.walletId);
      },
      startEngine: ensureEngine,
    }),
    [engine, scan, account, balancesTick, address, open],
  );
  return <PrivacyCtx.Provider value={value}>{children}</PrivacyCtx.Provider>;
}

export function usePrivacy() {
  const c = useContext(PrivacyCtx);
  if (!c) throw new Error('usePrivacy outside PrivacyProvider');
  return c;
}

// Tracks transactions sent from this browser: pending, confirmed or failed, with a toast for each.
// The list persists in localStorage so Activity can show them even when BscScan is not configured.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePublicClient } from 'wagmi';
import type { SupportedChainId } from '../config/chains';

export type TxKind = 'approve' | 'shield' | 'swap' | 'unshield' | 'agent' | 'vault' | 'fund' | 'withdraw';
export type TrackedTx = { hash: `0x${string}`; chainId: SupportedChainId; kind: TxKind; label: string; status: 'pending' | 'success' | 'failed'; at: number; seen?: boolean };

type Ctx = { txs: TrackedTx[]; track: (t: Omit<TrackedTx, 'status' | 'at'>) => Promise<'success' | 'failed'>; dismiss: (hash: string) => void };
const TxCtx = createContext<Ctx | null>(null);
const KEY = 'veilora:txs';
const MAX = 100;

function load(): TrackedTx[] {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as TrackedTx[]).slice(0, MAX);
  } catch {
    return [];
  }
}

export function TxProvider({ children }: { children: ReactNode }) {
  const [txs, setTxs] = useState<TrackedTx[]>(load);
  const bsc = usePublicClient({ chainId: 56 });
  const testnet = usePublicClient({ chainId: 97 });
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(txs.slice(0, MAX)));
  }, [txs]);

  const update = (hash: string, patch: Partial<TrackedTx>) => setTxs((all) => all.map((t) => (t.hash === hash ? { ...t, ...patch } : t)));

  const track = useCallback<Ctx['track']>(
    async (t) => {
      setTxs((all) => [{ ...t, status: 'pending', at: Date.now() }, ...all.filter((x) => x.hash !== t.hash)]);
      const client = t.chainId === 56 ? bsc : testnet;
      try {
        const r = await client!.waitForTransactionReceipt({ hash: t.hash, timeout: 180_000 });
        const status = r.status === 'success' ? 'success' : 'failed';
        update(t.hash, { status });
        return status;
      } catch {
        update(t.hash, { status: 'failed' });
        return 'failed';
      }
    },
    [bsc, testnet],
  );

  // Re-watch anything left pending by a previous visit.
  useEffect(() => {
    for (const t of txs) if (t.status === 'pending') void track(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<Ctx>(() => ({ txs, track, dismiss: (hash) => update(hash, { seen: true }) }), [txs, track]);
  return <TxCtx.Provider value={value}>{children}</TxCtx.Provider>;
}

export function useTxs() {
  const c = useContext(TxCtx);
  if (!c) throw new Error('useTxs outside TxProvider');
  return c;
}

/** Wallet errors worth showing in plain words. */
export function isUserRejection(e: unknown) {
  const s = String((e as { shortMessage?: string; message?: string })?.shortMessage ?? (e as Error)?.message ?? e);
  return /reject|denied|cancel/i.test(s);
}
export function errorText(e: unknown) {
  const x = e as { shortMessage?: string; message?: string };
  return (x?.shortMessage ?? x?.message ?? String(e)).split('\n')[0].slice(0, 240);
}
